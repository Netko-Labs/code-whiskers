import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  type FixTarget,
  isBotMention,
  isShuttingDown,
  mayCommand,
  runMention,
} from '@code-whiskers/whiskers-service'
import { SHUTTING_DOWN } from '../../shared'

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
  const payload = JSON.parse(raw) as {
    action?: string
    comment?: {
      id?: number
      body?: string
      path?: string
      line?: number | null
      start_line?: number | null
      author_association?: string
      user?: { login?: string; type?: string }
    }
    issue?: { number?: number; pull_request?: unknown }
    pull_request?: { number?: number }
    repository?: { name?: string; owner?: { login?: string } }
  }
  const owner = payload.repository?.owner?.login
  const repo = payload.repository?.name
  const prNumber = payload.pull_request?.number ?? payload.issue?.number
  const body = payload.comment?.body
  const author = payload.comment?.user?.login
  if (payload.action !== 'created' || !owner || !repo || !prNumber || !body || !author) {
    return { ok: true }
  }
  // Only PR conversations (issue_comment also fires on plain issues), only when this bot is
  // actually mentioned, and only by repo insiders: answers and fixes spend money.
  if (event === 'issue_comment' && !payload.issue?.pull_request) return { ok: true }
  if (!isBotMention(body, whiskersEnvConfig.github.botHandle)) return { ok: true }
  const actor = {
    login: author,
    association: payload.comment?.author_association,
    isBot: payload.comment?.user?.type === 'Bot',
  }
  if (!(await mayCommand({ owner, repo, prNumber }, actor))) return { ok: true }
  if (isShuttingDown()) return SHUTTING_DOWN

  if (delivery && taken.has(delivery)) return { ok: true }
  if (delivery) taken.add(delivery)

  const target: FixTarget =
    event === 'pull_request_review_comment'
      ? {
          commentId: payload.comment?.id ?? null,
          path: payload.comment?.path ?? null,
          startLine: payload.comment?.start_line ?? null,
          line: payload.comment?.line ?? null,
          body,
          author,
        }
      : { commentId: null, path: null, startLine: null, line: null, body, author }

  const source = {
    commentId: payload.comment?.id ?? null,
    isReviewComment: event === 'pull_request_review_comment',
  }
  void runMention({ owner, repo, prNumber }, target, source).catch((error) => {
    if (delivery) taken.delete(delivery)
    logger.error({ err: error instanceof Error ? error.message : String(error) }, 'mention crashed')
    reportError(error, { tags: { task: 'mention', repo: `${owner}/${repo}` } })
  })
  return { ok: true, queued: { owner, repo, prNumber, mention: true } }
}
