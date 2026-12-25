import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { reconcileIssueMirror } from '../mutations'
import { repeat } from '../shared'
import { MIRROR_FIRST_SWEEP_MS, MIRROR_SWEEP_INTERVAL_MS } from './constants'

const logger = createLogger('studio-issue-mirror')

async function sweep(): Promise<void> {
  const settled = await reconcileIssueMirror()
  if (settled > 0) logger.info({ settled }, 'issue decisions mirrored to whiskers')
}

/**
 * Keeps whiskers' issue mirror in step with studio's decisions. Returns a stop function. Without an
 * internal token there is no one to tell.
 */
export function startIssueMirrorSweep(): () => void {
  if (!studioEnvConfig.whiskers.internalToken) return () => undefined
  return repeat('issue-mirror', sweep, {
    firstAfterMs: MIRROR_FIRST_SWEEP_MS,
    everyMs: MIRROR_SWEEP_INTERVAL_MS,
  })
}
