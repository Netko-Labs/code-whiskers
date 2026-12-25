import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { CheckRerunEvent } from '@code-whiskers/whiskers-domain'
import { getOpenPullRequestsOn, getPullRequest, getReviewOfCommit } from '../../queries'
import { busyWith } from '../../shared/busy'
import { completeCheckRun } from '../check-run'
import { CHECK_NAME, GITHUB_ANSWER_MS } from '../constants'
import { inTime } from '../in-time'
import { isTransient } from '../retry'
import { repositorySettings } from '../watching'
import { admitKnownHead } from './admission'
import { passUnread } from './paused'
import { askGithubInTime } from './pull-request'
import { admitHead, answerTo, PAUSED } from './request'
import type { AskedPull, CheckRerun, PressedPull } from './types'
import { knownPushOf, refOf } from './utils'

const logger = createLogger('whiskers-review')

/**
 * The commit leads to the pull requests: GitHub names none for a fork. One check is about the one it
 * was opened for, all checks of a commit are about every open one that stands there.
 */
async function pressedPulls(event: CheckRerunEvent): Promise<PressedPull[]> {
  const { check_run: run, check_suite: suite, repository } = event
  const headSha = run ? run.head_sha : suite?.head_sha
  if (!headSha || (run && run.name !== CHECK_NAME)) return []
  const [owner = '', repo = ''] = repository.full_name.split('/')
  const reviewed = { id: repository.id, owner, repo }
  const review = await getReviewOfCommit(reviewed, headSha, Number(run?.external_id) || undefined)
  if (!review) return []
  const ref = refOf(review)
  const open = run ? [] : await getOpenPullRequestsOn(ref, headSha)
  if (open.length === 0) return [{ ref, headSha, review }]
  return await Promise.all(
    open.map(async (prNumber) => ({
      ref: { ...ref, prNumber },
      headSha,
      review: await getReviewOfCommit(reviewed, headSha, prNumber),
    })),
  )
}

const notRunAgain = ({ ref, headSha }: PressedPull, error: unknown): void =>
  logger.warn({ ...ref, headSha, err: error }, 'check not run again')

/** Without a word the button seems broken; a verdict that stands is left alone. */
async function sayPaused(pull: PressedPull): Promise<CheckRerun> {
  const { ref, headSha, review } = pull
  const isRead = review?.status === 'completed'
  const isPassed =
    isRead || (await passUnread(knownPushOf(ref, headSha, await getPullRequest(ref))))
  if (!isPassed && review) {
    await completeCheckRun(ref, review, { stopped: PAUSED.message }).catch((error: unknown) => {
      if (isTransient(error)) throw error
      notRunAgain(pull, error)
    })
  }
  return { prNumber: ref.prNumber, ...PAUSED }
}

async function ask(pull: PressedPull): Promise<AskedPull> {
  try {
    return { ...pull, news: await askGithubInTime(pull.ref) }
  } catch (error) {
    return { ...pull, error }
  }
}

async function runAgain(pull: AskedPull): Promise<CheckRerun | undefined> {
  const { ref, headSha, news, error } = pull
  const { prNumber } = ref
  if (news) {
    // The check of an older commit; the newest one has a review of its own, unless its diff is another now.
    if (news.pull.headSha !== headSha && !news.isNewBase) return undefined
    return { prNumber, ...(await admitHead(news)) }
  }
  if (isTransient(error)) {
    return { prNumber, ...(await answerTo(await admitKnownHead(ref, headSha), headSha)) }
  }
  notRunAgain(pull, error)
  return undefined
}

/**
 * Someone pressed Re-run on GitHub. Empty when there is nothing of ours to run again. Throws only
 * while none of the pull requests is under way, so that the event is delivered again: a delivery
 * more would have the others read and paid for twice.
 */
export async function rerunCheck(event: CheckRerunEvent): Promise<CheckRerun[]> {
  const pulls = await pressedPulls(event)
  if (pulls.length === 0) return []
  const { isWatched } = await repositorySettings(event.repository.full_name)
  if (!isWatched) {
    return await inTime(busyWith(Promise.all(pulls.map(sayPaused))), GITHUB_ANSWER_MS)
  }
  const asked = await Promise.all(pulls.map(ask))
  const silent = asked.find(({ news, error }) => !news && isTransient(error))
  if (silent && !asked.some(({ news }) => news)) throw silent.error
  const tried = await Promise.allSettled(asked.map(runAgain))
  const reruns = tried.flatMap((one) => (one.status === 'fulfilled' && one.value ? one.value : []))
  for (const [at, one] of tried.entries()) {
    if (one.status === 'fulfilled') continue
    if (reruns.length === 0) throw one.reason
    logger.error({ ...asked[at]?.ref, err: one.reason }, 'check not run again')
    reportError(one.reason, { tags: { task: 'review', repo: event.repository.full_name } })
  }
  return reruns
}
