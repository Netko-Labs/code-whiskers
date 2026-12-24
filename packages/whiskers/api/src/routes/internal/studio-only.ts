import { Elysia } from 'elysia'
import { authorized } from './authorized'

/**
 * `/v1` quotes private code and deletes projects, and studio decides who may ask. It is refused by
 * its path, before a body is read, so a route added under it is closed from the start.
 */
export const studioOnly = new Elysia({ name: 'studio-only' }).request(({ request, status }) => {
  // A preflight carries no credentials.
  if (request.method === 'OPTIONS') return
  // An address that cannot be read is refused too: without a host, the router reads on for a path.
  if (URL.parse(request.url)?.pathname.startsWith('/v1/') === false) return
  if (authorized(request.headers.get('authorization'))) return
  return status(401, { error: 'unauthorized' })
})
