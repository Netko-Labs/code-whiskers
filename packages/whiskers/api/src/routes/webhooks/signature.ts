import { createHmac, timingSafeEqual } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

export function validSignature(raw: string, signature: string | null): boolean {
  const secret = whiskersEnvConfig.github.webhookSecret
  // Unsigned webhooks pass only in dev — prod without a secret rejects everything.
  if (!secret) return whiskersEnvConfig.app.dev
  if (!signature?.startsWith('sha256=')) return false
  const expected = createHmac('sha256', secret).update(raw).digest('hex')
  const provided = signature.slice('sha256='.length)
  if (provided.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(provided, 'hex'), Buffer.from(expected, 'hex'))
}
