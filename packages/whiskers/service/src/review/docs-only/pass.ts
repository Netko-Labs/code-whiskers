import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { clearFindings, completeReview, createFindings } from '../../mutations'
import { getPreviousReview } from '../../queries'
import { publishMergeBrief } from '../brief-publish'
import { postCompletedCheckRun } from '../check-run'
import { isPartialSummary } from '../coverage'
import { dismissedAmong } from '../dismissed'
import { octokitFor, type PrHead, type PrRef } from '../github'
import { contractOfReview } from '../loop'
import { hasStandingApproval } from '../review-state'
import type { RepositorySettings } from '../types'
import { COMPARE_FILE_LIMIT, DOCS_ONLY_TITLE } from './constants'
import { docsOnlyCompletion, isDocsOnly } from './utils'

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
 * with no model call: `review` becomes a stored round for this head (same findings, same round
 * number) with a completed check. The first push of a PR is always reviewed, so every PR is read
 * at least once. Returns false when the push needs a real review.
 */
export async function passDocsOnly(
  ref: PrRef,
  head: PrHead,
  settings: RepositorySettings,
  review: Review,
): Promise<boolean> {
  if (!settings.isDocsOnlySkipped) return false
  const previous = await getPreviousReview(ref.owner, ref.repo, ref.prNumber, review.createdAt)
  // A partial review is no base to stand on; the next push reads the whole PR again.
  if (!previous || isPartialSummary(previous.review.summary)) return false
  if (previous.review.headSha === head.sha) return false
  const files = await changedFiles(ref, previous.review.headSha, head.sha).catch(() => null)
  if (!files || !isDocsOnly(files, settings.docsPaths)) return false
  // An approval GitHub dismissed on push needs a real review to post it again.
  if (previous.review.verdict === 'approve' && !(await hasStandingApproval(ref).catch(() => false)))
    return false

  const { review: last, findings } = previous
  await clearFindings(review.id)
  await createFindings(
    findings.map(({ id: _id, createdAt: _at, reviewId: _review, ...finding }) => ({
      ...finding,
      reviewId: review.id,
    })),
  )
  const passed = {
    status: 'completed',
    round: last.round,
    verdict: last.verdict,
    loopVerdict: last.loopVerdict,
    summary: `${DOCS_ONLY_TITLE}. ${last.summary ?? ''}`.trim(),
    model: null,
    diffScope: 'docs',
    deltaFrom: last.headSha,
    memoryApplied: last.memoryApplied,
    memorySkipped: last.memorySkipped,
  } satisfies Partial<Review>
  const isDismissed = await dismissedAmong(`${ref.owner}/${ref.repo}`, findings)
  const contract = contractOfReview(
    { ...review, ...passed },
    findings.filter((finding) => !isDismissed(finding)),
  )
  // Before the row is closed: until then the sweep finishes whatever a stopped worker left open.
  await postCompletedCheckRun(
    ref,
    review,
    docsOnlyCompletion({ ...contract, head: head.sha }, last.headSha),
  ).catch((error: unknown) => {
    logger.warn({ ...ref, err: String(error) }, 'docs-only check run not posted')
  })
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
  return true
}
