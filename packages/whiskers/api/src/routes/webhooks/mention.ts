import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  isBotMention,
  isShuttingDown,
  pullUnderCurrentName,
  readMention,
  runMention,
} from '@code-whiskers/whiskers-service'
import { SHUTTING_DOWN } from '../../shared'
import { ONLY_INSIDERS } from './constants'
import type { CommentEvent } from './types'

const logger = createLogger('whiskers-webhooks')

/**
 * Mentions this process has taken, by delivery. When only the answer to GitHub got lost, the event
 * is asked for again, and nobody wants two replies. One that broke leaves, so it can be repeated.
 */
const taken = new Set<string>()

/**
 * `@<botHandle>` in a PR comment or a review thread: fix, review, ignore, or a question. A throw is a
 * 500, which GitHub lists as a failed delivery, and those are asked for again.
 */
export async function handleMention(event: string, raw: string, delivery: string | null) {
  const { action, comment, issue, pull_request, repository }: CommentEvent = JSON.parse(raw)
  const owner = repository?.owner?.login
  const repo = repository?.name
  const prNumber = pull_request?.number ?? issue?.number
  const login = comment?.user?.login
  if (action !== 'created' || !owner || !repo || !prNumber || !comment?.body || !login) {
    return { ok: true }
  }
  // Only PR conversations (issue_comment also fires on plain issues), only when this bot is
  // actually mentioned.
  if (event === 'issue_comment' && !issue?.pull_request) return { ok: true }
  if (!isBotMention(comment.body, whiskersEnvConfig.github.botHandle)) return { ok: true }

  const ref = await pullUnderCurrentName({ owner, repo, prNumber }, repository.id)
  const isReviewComment = event === 'pull_request_review_comment'
  const request = await readMention(ref, {
    by: { login, association: comment.author_association, isBot: comment.user?.type === 'Bot' },
    body: comment.body,
    comment: isReviewComment ? comment : null,
  })
  if (!request) return { ok: true, refused: ONLY_INSIDERS }
  if (isShuttingDown()) return SHUTTING_DOWN

  if (delivery && taken.has(delivery)) return { ok: true }
  if (delivery) taken.add(delivery)

  const source = { commentId: Number(comment.id), isReviewComment }
  void runMention(ref, request, source).catch((error) => {
    if (delivery) taken.delete(delivery)
    logger.error({ err: error }, 'mention crashed')
    reportError(error, { tags: { task: 'mention', repo: `${ref.owner}/${ref.repo}` } })
  })
  return { ok: true, queued: { ...ref, mention: true } }
}
