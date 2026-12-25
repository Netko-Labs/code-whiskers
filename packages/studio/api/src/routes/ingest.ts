import { type Context, Elysia } from 'elysia'
import { forwardToWhiskers, postOnly } from '../shared'

/**
 * Any site may report its errors here: the key in a DSN is public and nothing is read back, so every
 * origin is let in and none with credentials. Answered by studio alone — it is the public host — and
 * only on these two paths: `/v1` goes through the same proxy and stays same-origin.
 */
const ANY_ORIGIN = {
  'access-control-allow-origin': '*',
  // An SDK that cannot read how long to wait after a 429 holds back everything for a minute.
  'access-control-expose-headers': 'retry-after, x-sentry-rate-limits',
}
const PREFLIGHT = {
  ...ANY_ORIGIN,
  'access-control-allow-methods': 'POST',
  // The wildcard does not cover `authorization`.
  'access-control-allow-headers': '*, authorization',
  'access-control-max-age': '86400',
}

const preflight = () => new Response(null, { status: 204, headers: PREFLIGHT })
const reports = postOnly('Sentry SDKs report here, with the key of the project.')

async function forward({ request, set }: Pick<Context, 'request' | 'set'>): Promise<Response> {
  // For the answer studio writes itself when the worker is away.
  Object.assign(set.headers, ANY_ORIGIN)
  // Until the old worker is gone after a deploy: to an origin it adds CORS headers of its own.
  const response = await forwardToWhiskers(request, { origin: null })
  return new Response(response.body, response)
}

/** Sentry SDKs post here; whiskers checks the DSN key. */
export const ingestRoutes = new Elysia({ name: 'ingest' })
  .options('/:projectId/envelope', preflight)
  .options('/:projectId/store', preflight)
  .post('/:projectId/envelope', forward)
  .post('/:projectId/store', forward)
  .all('/:projectId/envelope', reports)
  .all('/:projectId/store', reports)
