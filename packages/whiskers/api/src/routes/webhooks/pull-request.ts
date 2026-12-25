import { createLogger } from '@code-whiskers/logger'
import { type PullRequestEvent, PullRequestEventSchema } from '@code-whiskers/whiskers-domain'
import { receivePullRequest, type WantedReview } from '@code-whiskers/whiskers-service'
import { REVIEWED_ACTIONS } from './constants'

const logger = createLogger('whiskers-webhooks')

function wantedReview({ action, changes }: PullRequestEvent): WantedReview {
  // The same commits against another base branch are another diff.
  if (action === 'edited') return changes?.base ? 'whole_diff' : 'none'
  return REVIEWED_ACTIONS.has(action) ? 'push' : 'none'
}

/**
 * Answers once the event is in the database; the review runs on its own. A throw is a 500, which
 * GitHub lists as a failed delivery, and those are asked for again.
 */
export async function handlePullRequest(raw: string) {
  const event = PullRequestEventSchema.safeParse(JSON.parse(raw))
  if (!event.success) {
    logger.warn({ err: event.error.message }, 'pull request webhook not understood')
    return { ok: true }
  }
  const queued = await receivePullRequest(event.data, wantedReview(event.data))
  return { ok: true, ...(queued && { queued }) }
}
