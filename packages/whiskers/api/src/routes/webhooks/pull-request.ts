import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { isBotLogin, runReview } from '@code-whiskers/whiskers-service'
import { REVIEWED_ACTIONS } from './constants'

const logger = createLogger('whiskers-webhooks')

export function handlePullRequest(raw: string) {
  const payload = JSON.parse(raw) as {
    action?: string
    number?: number
    repository?: { name?: string; owner?: { login?: string } }
    sender?: { login?: string }
  }
  const owner = payload.repository?.owner?.login
  const repo = payload.repository?.name
  const prNumber = payload.number
  if (!payload.action || !REVIEWED_ACTIONS.has(payload.action) || !owner || !repo || !prNumber) {
    return { ok: true }
  }
  // A synchronize fired by the bot's own fix push needs no self-review —
  // the fix already answers a review thread on this PR.
  if (
    payload.action === 'synchronize' &&
    isBotLogin(payload.sender?.login, whiskersEnvConfig.github.botHandle)
  ) {
    return { ok: true }
  }

  // Ack the webhook immediately; the review runs in the background.
  void runReview({ owner, repo, prNumber }).catch((error) => {
    logger.error({ err: error instanceof Error ? error.message : String(error) }, 'review crashed')
    reportError(error, { tags: { task: 'review', repo: `${owner}/${repo}` } })
  })
  return { ok: true, queued: { owner, repo, prNumber } }
}
