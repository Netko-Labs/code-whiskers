import { Elysia } from 'elysia'
import { authorized } from './authorized'

const FOR_STUDIO = /^\/(v1|internal)(\/|$)/

/**
 * `/v1` quotes private code and deletes projects, and studio decides who may ask. It is refused by
 * its path, before a body is read, so a route added under it is closed from the start. `/internal`,
 * which studio asks for itself, is closed the same way.
 */
export const studioOnly = new Elysia({ name: 'studio-only' }).request(({ request, status }) => {
  // An address that cannot be read is refused too: without a host, the router reads on for a path.
  const url = URL.parse(request.url)
  if (url && !FOR_STUDIO.test(url.pathname)) return
  if (authorized(request.headers.get('authorization'))) return
  return status(401, { error: 'unauthorized' })
})
