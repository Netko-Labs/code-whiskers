import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { finishIssueDeletions, reconcileIssueMirror } from '../mutations'
import { repeat } from '../shared'
import { MIRROR_FIRST_SWEEP_MS, MIRROR_SWEEP_INTERVAL_MS } from './constants'

const logger = createLogger('studio-issue-mirror')

export async function sweepIssues(now = new Date()): Promise<void> {
  const settled = await reconcileIssueMirror(now)
  if (settled > 0) logger.info({ settled }, 'issue decisions mirrored to whiskers')
  await finishIssueDeletions(now)
}

/**
 * Keeps whiskers' issues in step with studio's decisions, and finishes the deletions that broke off.
 * Returns a stop function. Without an internal token there is no one to tell.
 */
export function startIssueMirrorSweep(): () => void {
  if (!studioEnvConfig.whiskers.internalToken) return () => undefined
  return repeat('issue-mirror', sweepIssues, {
    firstAfterMs: MIRROR_FIRST_SWEEP_MS,
    everyMs: MIRROR_SWEEP_INTERVAL_MS,
  })
}
