import { timingSafeEqual } from 'node:crypto'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { Elysia } from 'elysia'

const UNDER_INTERNAL = /^\/api\/internal(\/|$)/

/**
 * Studio fronts the public hostname, so what whiskers calls is reachable from the internet and
 * needs the token both apps share. An unset one leaves the surface closed rather than open.
 */
export function authorized(header: string | null | undefined): boolean {
  const token = studioEnvConfig.whiskers.internalToken
  if (!token) return false
  const expected = Buffer.from(`Bearer ${token}`)
  const provided = Buffer.from(header ?? '')
  // Byte lengths, not string lengths: timingSafeEqual throws when they differ.
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

/** Refused by its path, before a body is read, so a route added under it is closed from the start. */
export const whiskersOnly = new Elysia({ name: 'whiskers-only' }).request(({ request, status }) => {
  const url = URL.parse(request.url)
  if (url && !UNDER_INTERNAL.test(url.pathname)) return
  if (authorized(request.headers.get('authorization'))) return
  return status(401, 'Unauthorized')
})
