import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { isSameSecret } from '@code-whiskers/whiskers-service'

export function validSignature(raw: string, signature: string | null): boolean {
  const secret = whiskersEnvConfig.github.webhookSecret
  // Unsigned webhooks pass only in dev — prod without a secret rejects everything.
  if (!secret) return whiskersEnvConfig.app.dev
  const expected = createHmac('sha256', secret).update(raw).digest('hex')
  return isSameSecret(`sha256=${expected}`, signature ?? '')
}
