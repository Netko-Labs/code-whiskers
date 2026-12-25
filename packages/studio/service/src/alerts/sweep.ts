import { createLogger } from '@code-whiskers/logger'
import { repeat } from '../shared'
import { DELIVERY_DRAIN_MS, DELIVERY_SWEEP_INTERVAL_MS } from './constants'
import { armRulesAwaitingDestination } from './defaults'
import { resumeDeliveries, settleDeliveries } from './delivery'

const logger = createLogger('studio-alert-delivery')

/** What a container that went away, or an older one beside it, left half done. */
export async function sweepAlerts(): Promise<void> {
  await armRulesAwaitingDestination()
  const resumed = await resumeDeliveries()
  if (resumed > 0) logger.info({ resumed }, 'alert deliveries resumed after a restart')
}

/** Returns a stop function that lets requests under way finish, within reason. */
export function startAlertDeliverySweep(): () => Promise<void> {
  const stop = repeat('alert-delivery', sweepAlerts, {
    firstAfterMs: DELIVERY_SWEEP_INTERVAL_MS,
    everyMs: DELIVERY_SWEEP_INTERVAL_MS,
  })
  return async () => {
    stop()
    await Promise.race([settleDeliveries(), Bun.sleep(DELIVERY_DRAIN_MS)])
  }
}
