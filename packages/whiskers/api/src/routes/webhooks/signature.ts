import { createHmac, timingSafeEqual } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

export function validSignature(raw: string, signature: string | null): boolean {
  const secret = whiskersEnvConfig.github.webhookSecret
  // Unsigned webhooks pass only in dev — prod without a secret rejects everything.
  if (!secret) return whiskersEnvConfig.app.dev
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`)
  const provided = Buffer.from(signature ?? '')
  // Byte lengths, not string lengths: timingSafeEqual throws when they differ.
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}
