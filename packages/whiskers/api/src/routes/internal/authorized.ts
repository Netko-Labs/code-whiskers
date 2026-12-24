import { timingSafeEqual } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

/** Studio → whiskers. Not forwarded publicly, and still token-checked in case that changes. */
export function authorized(header: string | null): boolean {
  const token = whiskersEnvConfig.app.internalToken
  if (!token) return false
  const expected = Buffer.from(`Bearer ${token}`)
  const provided = Buffer.from(header ?? '')
  // Byte lengths, not string lengths: timingSafeEqual throws when they differ.
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}
