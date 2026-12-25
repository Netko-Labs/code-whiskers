import { createLogger } from '@code-whiskers/logger'
import { repeat } from '../shared/repeat'
import { RETENTION_INTERVAL_MS } from './constants'
import { expireTelemetry } from './ingest'

const logger = createLogger('whiskers-retention')

async function expire(): Promise<void> {
  const removed = await expireTelemetry()
  if (removed.logs || removed.spans || removed.events) logger.info(removed, 'expired telemetry')
}

export function startRetentionLoop(): void {
  repeat('retention', expire, { firstAfterMs: 0, everyMs: RETENTION_INTERVAL_MS })
}
