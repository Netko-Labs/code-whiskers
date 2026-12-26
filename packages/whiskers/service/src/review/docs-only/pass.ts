import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { clearFindings, completeReview, createFindings } from '../../mutations'
import { getLoopHistory, getPreviousReview } from '../../queries'
import { publishMergeBrief } from '../brief-publish'
import { postCompletedCheckRun } from '../check-run'
import { COMPARE_FILE_LIMIT } from '../constants'
import { isPartialSummary } from '../coverage'
import { fetchChange, knownAfter, mergedFiles } from '../delta'
import { fetchDiffBetween, octokitFor, type PrHead, type PrRef } from '../github'
import { answeredBefore, findingRows, historyUntil } from '../loop'
import { isOpenedSince } from '../pipeline'
import { followVerdict, weighNow } from '../recompute'
import { standingVerdict } from '../review-state'
import type { RepositorySettings } from '../types'
import type { DocsOnlyOutcome } from './types'
import { docsOnlyCompletion, docsOnlySummary, isDocsOnly } from './utils'

const logger = createLogger('whiskers-review')

/** Files changed from `fromSha` to `toSha`, or null when history was rewritten or the list is cut. */
async function changedFiles(ref: PrRef, fromSha: string, toSha: string): Promise<string[] | null> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/compare/{basehead}', {
    owner: ref.owner,
    repo: ref.repo,
    basehead: `${fromSha}...${toSha}`,
  })
  const files = data.files ?? []
  if (data.status !== 'ahead' || files.length >= COMPARE_FILE_LIMIT) return null
  return files.flatMap((file) => [file.filename, file.previous_filename ?? []].flat())
}

/**
 * A push that changed only docs since the last completed review passes on that review's verdict,
 * with no model call: `review` becomes a stored round for this head (same round number, and the
 * same findings but for what people decided since) with a completed check. The first push of a PR
 * is always reviewed, so every PR is read at least once. While blockers are open there is no such
 * pass: docs can be what settles one. Nor is there when the base branch, merged in it, changed docs
 * of the pull request as well.
 */
export async function passDocsOnly(
  ref: PrRef,
  head: PrHead,
  settings: RepositorySettings,
  review: Review,
): Promise<DocsOnlyOutcome> {
  if (!settings.isDocsOnlySkipped) return 'reviewable'
  const previous = await getPreviousReview(ref.owner, ref.repo, ref.prNumber, review.createdAt)
  // A partial review is no base to stand on; the next push reads the whole PR again.
  if (!previous || isPartialSummary(previous.review.summary)) return 'reviewable'
  if (previous.review.headSha === head.sha) return 'reviewable'
  const files = await changedFiles(ref, previous.review.headSha, head.sha).catch(() => null)
  if (!files || !isDocsOnly(files, settings.docsPaths)) return 'reviewable'
  if (await isOpenedSince(ref, previous.review.remarks, settings.unreviewedPaths)) {
    return 'reviewable'
  }
  // An approval GitHub dismissed on push needs a real review to post it again.
  if (previous.review.verdict === 'approve') {
    const standing = await standingVerdict(ref).catch(() => undefined)
    if (standing !== 'approve') return 'reviewable'
  }

  const { review: last, findings } = previous
  const [stored, { change }, push] = await Promise.all([
    getLoopHistory(ref.owner, ref.repo, ref.prNumber),
    fetchChange(ref, head),
    fetchDiffBetween(ref, last.headSha, head.sha).catch(() => ''),
  ])
  // Whoever answered a finding since, or opened it again, was told that the next review counts it.
  const weighed = await weighNow(ref, last, historyUntil(stored, review.createdAt))
  if (!weighed) return 'reviewable'
  const isToBeRead = mergedFiles(last, change, { raw: push, own: push }).again.length > 0
  if (weighed.contract.blockers.length > 0 || isToBeRead) return 'blocked'
  // The last round has named the others itself.
  const withdrawnSinceLastRound = weighed.withdrawn
  const contract = {
    ...weighed.contract,
    head: head.sha,
    fixed_since_last_round: [],
    withdrawn_since_last_round: withdrawnSinceLastRound,
  }
  const answered = new Set(weighed.answered.map(({ id }) => id))
  await clearFindings(review.id)
  await createFindings([
    ...findings
      .filter(({ id }) => !answered.has(id))
      .map(({ id: _id, createdAt: _at, ...finding }) => ({ ...finding, reviewId: review.id })),
    ...findingRows(review.id, [...weighed.reopened, ...weighed.dismissed]),
  ])
  const passed = {
    status: 'completed',
    round: last.round,
    verdict: weighed.report.review.verdict,
    loopVerdict: contract.verdict,
    summary: docsOnlySummary(last.summary),
    model: null,
    diffScope: 'docs',
    deltaFrom: last.headSha,
    withdrawnSinceLastRound,
    answered: weighed.answered.map(answeredBefore(review.id)),
    memoryApplied: last.memoryApplied,
    memorySkipped: last.memorySkipped,
    remarks: last.remarks,
    readChange: knownAfter(last, change),
  } satisfies Partial<Review>
  await followVerdict(ref, last, { ...weighed, contract })
  // Before the row is closed: until then the sweep finishes whatever a stopped worker left open.
  await postCompletedCheckRun(ref, review, docsOnlyCompletion(contract, last.headSha)).catch(
    (error: unknown) => {
      logger.warn({ ...ref, err: error }, 'docs-only check run not posted')
    },
  )
  await completeReview(review.id, passed)
  await publishMergeBrief(ref)
  logger.info(
    {
      ...ref,
      headSha: head.sha,
      from: last.headSha,
      files: files.length,
      verdict: contract.verdict,
    },
    'docs-only push — passed on the last round, no model call',
  )
  return 'passed'
}
