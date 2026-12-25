import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { repeat } from '../shared'
import { MEMBERSHIP_FIRST_SWEEP_MS, MEMBERSHIP_SWEEP_INTERVAL_MS } from './constants'
import { recheckStaleMembers } from './recheck'

const logger = createLogger('studio-membership-sweep')

async function sweep(): Promise<void> {
  const checked = await recheckStaleMembers()
  if (checked > 0) logger.info({ checked }, 'memberships re-checked with GitHub')
}

/** Returns a stop function; without an internal token it never runs. */
export function startMembershipSweep(): () => void {
  if (!studioEnvConfig.whiskers.internalToken) return () => undefined
  return repeat('membership', sweep, {
    firstAfterMs: MEMBERSHIP_FIRST_SWEEP_MS,
    everyMs: MEMBERSHIP_SWEEP_INTERVAL_MS,
  })
}
