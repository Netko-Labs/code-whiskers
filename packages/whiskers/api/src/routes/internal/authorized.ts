import { timingSafeEqual } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

/** Studio → whiskers. Not forwarded publicly, and still token-checked in case that changes. */
export function authorized(header: string | null): boolean {
  const expected = whiskersEnvConfig.app.internalToken
  if (!expected) return false
  const provided = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : ''
  if (provided.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
}
