import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Review } from '@code-whiskers/whiskers-domain'
import { isBotLogin } from '../shared/bot'
import { fetchPrHead, octokitFor, type PrRef, postPrVerdict } from './github'

const STATE_OF = { approve: 'APPROVED', request_changes: 'CHANGES_REQUESTED' } as const

/** The bot's own reviews on this pull request, oldest first. */
async function ownReviews(ref: PrRef): Promise<{ id: number; state: string }[]> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const reviews = await octokit.paginate('GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews', {
    owner: ref.owner,
    repo: ref.repo,
    pull_number: ref.prNumber,
    per_page: 100,
  })
  return reviews.filter((review) =>
    isBotLogin(review.user?.login, whiskersEnvConfig.github.botHandle),
  )
}

async function dismissOwn(ref: PrRef, state: string, message: string): Promise<number> {
  const standing = (await ownReviews(ref)).filter((review) => review.state === state)
  const octokit = await octokitFor(ref.owner, ref.repo)
  for (const review of standing) {
    await octokit.request(
      'PUT /repos/{owner}/{repo}/pulls/{pull_number}/reviews/{review_id}/dismissals',
      {
        owner: ref.owner,
        repo: ref.repo,
        pull_number: ref.prNumber,
        review_id: review.id,
        message,
        event: 'DISMISS',
      },
    )
  }
  return standing.length
}

/**
 * GitHub keeps a reviewer's "changes requested" standing until that reviewer dismisses it. Once
 * a later commit reviews clean, the bot's own earlier blocks are dismissed so they stop gating
 * the merge.
 */
export async function dismissStaleBlocks(ref: PrRef, headSha: string): Promise<number> {
  const message = `Superseded — ${headSha.slice(0, 7)} reviewed clean.`
  return await dismissOwn(ref, 'CHANGES_REQUESTED', message)
}

/** An approval of an earlier push does not cover one the bot could not read whole. */
export async function withdrawApprovals(ref: PrRef, headSha: string): Promise<number> {
  const message = `Withdrawn — ${headSha.slice(0, 7)} was not read in full.`
  return await dismissOwn(ref, 'APPROVED', message)
}

/** The bot's last verdict GitHub keeps. Replies post as COMMENTED reviews and say nothing. */
function standingState(states: string[]): string | undefined {
  return states.findLast((state) => state !== 'COMMENTED')
}

/**
 * Whether the bot's verdict still stands as an approval; a ruleset that dismisses stale approvals
 * on push leaves the last verdict DISMISSED.
 */
export function isApprovalStanding(states: string[]): boolean {
  return standingState(states) === 'APPROVED'
}

export async function hasStandingApproval(ref: PrRef): Promise<boolean> {
  return isApprovalStanding((await ownReviews(ref)).map((review) => review.state))
}

/**
 * Tells GitHub a verdict that changed without a new review. A partial review vouches for nothing, so
 * when its last blocker is answered the block stays, for a person or the next review to lift.
 */
export async function restateVerdict(
  ref: PrRef,
  headSha: string,
  verdict: NonNullable<Review['verdict']>,
  body: string,
): Promise<void> {
  if (verdict === 'comment') return
  const standing = standingState((await ownReviews(ref)).map(({ state }) => state))
  if (standing !== STATE_OF[verdict]) await postPrVerdict(ref, headSha, verdict, body)
  if (verdict === 'approve') {
    await dismissOwn(
      ref,
      'CHANGES_REQUESTED',
      'Every blocker was answered, dismissed or withdrawn.',
    )
  }
}

/**
 * Whether this commit is still the PR's head. A slow review of an older push must not post over,
 * or dismiss the block of, the review of a newer one. Unknown counts as current.
 */
export async function isStillHead(ref: PrRef, sha: string): Promise<boolean> {
  return await fetchPrHead(ref)
    .then((head) => head.sha === sha)
    .catch(() => true)
}
