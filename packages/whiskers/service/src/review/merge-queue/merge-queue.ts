import { createLogger } from '@code-whiskers/logger'
import type { MergeGroupEvent, Review } from '@code-whiskers/whiskers-domain'
import { hasGithubApp } from '../../github-access'
import { isLeftByPause } from '../../mutations'
import {
  getEarlierVerdict,
  getLoopHistory,
  getNewestAttempt,
  getReview,
  getStandingReview,
} from '../../queries'
import { dropStudioCache } from '../../shared/studio'
import { asCode } from '../../shared/words'
import { completionOf, sendCompletion } from '../check-run'
import { GITHUB_ANSWER_MS } from '../constants'
import { coverageOf, isWhole } from '../coverage'
import { dismissedBy } from '../dismissed'
import type { PrRef } from '../github'
import { inTime } from '../in-time'
import { contractOfReview, findingOfRow, withAnswered } from '../loop'
import { betweenDecisions } from '../recompute'
import { pullUnderCurrentName } from '../run'
import { reviewVerdict, suppressedFindings } from '../settle'
import { storedReport } from '../stored-report'
import { readSuppressions } from '../suppressions'
import type { CheckCompletion } from '../types'
import { isRepositoryWatched } from '../watching'
import {
  leftUnread,
  linkOf,
  nothingToGoBy,
  queuedPull,
  queuedVerdict,
  withoutVerdict,
} from './utils'

const logger = createLogger('whiskers-review')

/** What the check of the pull request says of this review now: no model is asked. */
async function checkOf(ref: PrRef, review: Review): Promise<CheckCompletion> {
  dropStudioCache('suppressions')
  const [history, stored, listed] = await Promise.all([
    getLoopHistory(ref.owner, ref.repo, ref.prNumber),
    getReview(review.id),
    readSuppressions(`${ref.owner}/${ref.repo}`),
  ])
  const rows = stored?.findings ?? []
  const dismissed = suppressedFindings(listed?.suppressions ?? [])
  const isDismissed = dismissedBy(dismissed, [...withAnswered(history).findings, ...rows])
  const open = rows.filter((row) => !isDismissed(row))
  const contract = contractOfReview(review, open)
  // The stored verdict counts the dismissals; which row each is about, only studio knows.
  if (!listed && contract.verdict !== review.loopVerdict) {
    throw new Error('studio did not say which findings were dismissed')
  }
  const findings = open.map((row) => findingOfRow(row, ref, contract.round))
  const verdict = reviewVerdict(findings, isWhole(coverageOf(review)))
  const report = storedReport(review, verdict, findings)
  return completionOf(ref, review.headSha, { report, contract })
}

/** Its verdict is on GitHub a moment before its row is closed, and a green one opens the queue. */
const isBeingTold = ({ status, loopVerdict }: Review): boolean =>
  status === 'running' && loopVerdict !== null

async function standingOf(ref: PrRef): Promise<CheckCompletion> {
  const { owner, repo, prNumber } = ref
  if (!(await isRepositoryWatched(`${owner}/${repo}`))) {
    return nothingToGoBy('Reviews are paused', 'Reviews are paused for this repository.')
  }
  const { attempt, pull } = await getNewestAttempt(owner, repo, prNumber)
  if (!attempt) return nothingToGoBy(`#${prNumber}: not reviewed`, `${linkOf(ref)} has no review.`)
  const headSha = pull?.headSha ?? attempt.headSha
  const isLastWord = attempt.headSha === headSha && isBeingTold(attempt)
  const review = isLastWord ? attempt : await getStandingReview(ref, headSha)
  if (review) return queuedVerdict(ref, await checkOf(ref, review))
  if (attempt.headSha !== headSha || !isLeftByPause(attempt)) return withoutVerdict(ref, attempt)
  // Reviews are on again, and the check of the pull request still passes unread.
  const before = await getEarlierVerdict(attempt)
  return before === 'held' ? withoutVerdict(ref, attempt) : leftUnread(ref, before === 'cleared')
}

/**
 * GitHub's merge queue builds commits of its own and waits for the required checks on them. This is
 * ours, with what stands on the pull request: no model reads the commit. Throws when GitHub does not
 * take it, so that the event is delivered again.
 */
export async function answerMergeQueue({
  merge_group: { head_ref: branch, head_sha: headSha },
  repository,
}: MergeGroupEvent): Promise<CheckCompletion['conclusion'] | undefined> {
  // Only an App can write a check.
  if (!hasGithubApp()) return undefined
  const [owner = '', repo = ''] = repository.full_name.split('/')
  const prNumber = queuedPull(branch)
  const pull = prNumber
    ? await pullUnderCurrentName({ owner, repo, prNumber }, repository.id)
    : undefined
  const done = pull
    ? await inTime(
        betweenDecisions(pull, () => standingOf(pull)),
        GITHUB_ANSWER_MS,
      )
    : nothingToGoBy('No pull request to go by', `${asCode(branch)} names no pull request.`)
  const ref = pull ?? { owner, repo, prNumber }
  await inTime(sendCompletion(ref, headSha, null, done), GITHUB_ANSWER_MS)
  logger.info({ ...ref, headSha, says: done.conclusion }, 'merge queue answered')
  return done.conclusion
}
