import { createHash } from 'node:crypto'
import { type SentryEvent, SentryUserSchema } from '@code-whiskers/whiskers-domain'
import { AUTO_IP_ADDRESS } from './constants'

function present(value: string | number | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined
  const text = String(value)
  return text === '' ? undefined : text
}

/**
 * Who hit the error, hashed: counting people needs no name. The payload next to it still holds the
 * user as the SDK sent it, until the event expires. Migration 0006 filled the older rows by this
 * rule: with another one, a person who comes back counts twice. A name was added since, and comes
 * last so that it only counts where nobody was counted before.
 */
export function userKeyOf(event: SentryEvent): string | null {
  const parsed = SentryUserSchema.safeParse(event.user)
  if (!parsed.success) return null
  const { id, email, ip_address: ip, username } = parsed.data
  const address = ip === AUTO_IP_ADDRESS ? undefined : present(ip)
  const raw = present(id) ?? present(email) ?? address ?? present(username)
  return raw ? createHash('sha256').update(raw).digest('hex') : null
}
