import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { isSameSecret } from '@code-whiskers/whiskers-service'

/** Studio → whiskers. Not forwarded publicly, and still token-checked in case that changes. */
export function authorized(header: string | null): boolean {
  const token = whiskersEnvConfig.app.internalToken
  return Boolean(token) && isSameSecret(`Bearer ${token}`, header ?? '')
}
