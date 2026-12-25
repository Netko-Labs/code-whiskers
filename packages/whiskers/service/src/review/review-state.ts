import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { getStackPlace } from '../queries'
import { isBotLogin } from '../shared/bot'
import {
  fetchPrHead,
  joinedStackAt,
  type OwnVerdict,
  octokitFor,
  type PrRef,
  postPrVerdict,
} from './github'
import { renderReviewMarker, splitHidden } from './render'
import type { PostedVerdict } from './types'

const VERDICT_OF: Partial<Record<string, PostedVerdict>> = {
  APPROVED: 'approve',
  CHANGES_REQUESTED: 'request_changes',
}

/** Everybody's reviews on this pull request, oldest first. */
async function reviewsOf({ owner, repo, prNumber }: PrRef) {
  const octokit = await octokitFor(owner, repo)
  return await octokit.paginate('GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews', {
    owner,
    repo,
    pull_number: prNumber,
    per_page: 100,
  })
}

async function ownReviews(ref: PrRef) {
  return (await reviewsOf(ref)).filter(({ user }) =>
    isBotLogin(user?.login, whiskersEnvConfig.github.botHandle),
  )
}

/** GitHub's id of the review it has of the one stored under `reviewId`; null when it has none. */
export async function findPostedReview(ref: PrRef, reviewId: string): Promise<number | null> {
  const marker = renderReviewMarker(reviewId).trim()
  // Whoever posted it: with a personal token that is no bot.
  const posted = (await reviewsOf(ref)).find(({ body }) =>
    splitHidden(body).hidden.includes(marker),
  )
  return posted?.id ?? null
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
 * GitHub counts a reviewer's last verdict, so the approval just posted already lifts the bot's own
 * "changes requested". Dismissing those too leaves no red review beside it in the list.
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

/** Replies post as COMMENTED reviews and say nothing. */
const isVerdict = (state: string): boolean => state !== 'COMMENTED'

/** The bot's verdict among the states of its reviews. */
export function standingAmong(states: string[]): PostedVerdict | undefined {
  return VERDICT_OF[states.findLast(isVerdict) ?? '']
}

/**
 * GitHub counts nothing from before a pull request joined its stack, but on the lowest layer, which
 * goes into the same branch as before. Times have whole seconds: what was said in the one it joined
 * in may have come before.
 */
async function isSaidInStack(ref: PrRef, at: string | undefined): Promise<boolean> {
  const place = await getStackPlace(ref)
  if (!at || !place || place.layer === 1) return true
  const joinedAt = await joinedStackAt(ref)
  return !joinedAt || Date.parse(at) > joinedAt.getTime()
}

/**
 * The bot's last verdict on GitHub, if any: a ruleset that dismisses stale approvals on push leaves
 * the last one DISMISSED.
 */
export async function ownVerdict(ref: PrRef): Promise<OwnVerdict | undefined> {
  const reviews = await ownReviews(ref)
  const verdict = standingAmong(reviews.map(({ state }) => state))
  if (!verdict) return undefined
  const said = reviews.findLast(({ state }) => isVerdict(state))
  return { verdict, isCounted: await isSaidInStack(ref, said?.submitted_at) }
}

/** The verdict GitHub counts as the bot's, if any. */
export async function standingVerdict(ref: PrRef): Promise<PostedVerdict | undefined> {
  const last = await ownVerdict(ref)
  return last?.isCounted ? last.verdict : undefined
}

/**
 * Tells GitHub a verdict that changed without a new review. A partial review vouches for nothing, so
 * when its last blocker is answered the block stays, for a person or the next review to lift.
 */
export async function restateVerdict(
  ref: PrRef,
  headSha: string,
  verdict: PostedVerdict,
  body: string,
): Promise<void> {
  if (verdict === 'comment') return
  if ((await standingVerdict(ref)) !== verdict) await postPrVerdict(ref, headSha, verdict, body)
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
