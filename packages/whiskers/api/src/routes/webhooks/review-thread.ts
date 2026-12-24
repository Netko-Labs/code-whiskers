import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  applyDecision,
  isBotLogin,
  isShuttingDown,
  threadEventArrived,
} from '@code-whiskers/whiskers-service'
import { SHUTTING_DOWN } from '../../shared'
import { THREAD_ACTIONS } from './constants'

/** Somebody resolved a finding's conversation, or opened it again: that counts at once. */
export function handleReviewThread(raw: string) {
  const payload = JSON.parse(raw) as {
    action?: string
    thread?: { comments?: { user?: { login?: string } }[] }
    pull_request?: { number?: number }
    repository?: { name?: string; owner?: { login?: string } }
    sender?: { login?: string }
  }
  const owner = payload.repository?.owner?.login
  const repo = payload.repository?.name
  const prNumber = payload.pull_request?.number
  threadEventArrived()
  if (!payload.action || !THREAD_ACTIONS.has(payload.action) || !owner || !repo || !prNumber) {
    return { ok: true }
  }
  const { botHandle } = whiskersEnvConfig.github
  // The bot's own closings follow a verdict already, and other conversations hold no finding.
  const isFinding = isBotLogin(payload.thread?.comments?.[0]?.user?.login, botHandle)
  if (!isFinding || isBotLogin(payload.sender?.login, botHandle)) return { ok: true }

  if (isShuttingDown()) return SHUTTING_DOWN
  void applyDecision({ owner, repo, prNumber })
  return { ok: true, queued: { owner, repo, prNumber } }
}
