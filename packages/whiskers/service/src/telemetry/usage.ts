import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { rollUpUsage } from '../mutations/usage'
import { USAGE_INTERVAL_MS } from './constants'

const logger = createLogger('whiskers-usage')

export function startUsageLoop(): void {
  const run = () =>
    rollUpUsage().catch((error) => {
      logger.warn({ err: String(error) }, 'usage pass failed')
      reportError(error, { tags: { task: 'usage' } })
    })
  void run()
  setInterval(() => void run(), USAGE_INTERVAL_MS)
}
