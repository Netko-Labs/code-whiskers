import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { MEMBERSHIP_FIRST_SWEEP_MS, MEMBERSHIP_SWEEP_INTERVAL_MS } from './constants'
import { recheckStaleMembers } from './recheck'

const logger = createLogger('studio-membership-sweep')

/** Never two passes at once. Returns a stop function; without an internal token it never runs. */
export function startMembershipSweep(): () => void {
  if (!studioEnvConfig.whiskers.internalToken) return () => undefined
  let isRunning = false
  const sweep = async () => {
    if (isRunning) return
    isRunning = true
    try {
      const checked = await recheckStaleMembers()
      if (checked > 0) logger.info({ checked }, 'memberships re-checked with GitHub')
    } catch (error) {
      logger.warn({ err: String(error) }, 'membership sweep failed')
    } finally {
      isRunning = false
    }
  }
  const first = setTimeout(() => void sweep(), MEMBERSHIP_FIRST_SWEEP_MS)
  const every = setInterval(() => void sweep(), MEMBERSHIP_SWEEP_INTERVAL_MS)
  first.unref()
  every.unref()
  return () => {
    clearTimeout(first)
    clearInterval(every)
  }
}
