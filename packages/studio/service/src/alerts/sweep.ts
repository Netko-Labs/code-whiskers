import { createLogger } from '@code-whiskers/logger'
import { DELIVERY_DRAIN_MS, DELIVERY_SWEEP_INTERVAL_MS } from './constants'
import { resumeDeliveries, settleDeliveries } from './delivery'

const logger = createLogger('studio-alert-delivery')

/** Returns a stop function that lets requests under way finish, within reason. */
export function startAlertDeliverySweep(): () => Promise<void> {
  let isRunning = false
  const sweep = async () => {
    if (isRunning) return
    isRunning = true
    try {
      const resumed = await resumeDeliveries()
      if (resumed > 0) logger.info({ resumed }, 'alert deliveries resumed after a restart')
    } catch (error) {
      logger.warn({ err: String(error) }, 'alert delivery sweep failed')
    } finally {
      isRunning = false
    }
  }
  const every = setInterval(() => void sweep(), DELIVERY_SWEEP_INTERVAL_MS)
  every.unref()
  return async () => {
    clearInterval(every)
    await Promise.race([settleDeliveries(), Bun.sleep(DELIVERY_DRAIN_MS)])
  }
}
