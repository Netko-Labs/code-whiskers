import { readCapped } from '@code-whiskers/observability/server'
import { MAX_BODY_BYTES } from './constants'

/** MCP asks for a key before it reads, and the worker caps what an SDK sends. */
const READS_ITS_OWN = /^\/api\/(mcp|\d+\/(envelope|store))\/?$/

/** Null when the body is over the limit. One that comes without its length is read here. */
async function withinLimit(request: Request): Promise<Request | null> {
  if (READS_ITS_OWN.test(new URL(request.url).pathname)) return request
  const declared = request.headers.get('content-length')
  if (declared !== null) return Number(declared) > MAX_BODY_BYTES ? null : request
  if (!request.body) return request
  const body = await readCapped(request, MAX_BODY_BYTES)
  return body && new Request(request, { body })
}

/**
 * For handlers that parse a body before they ask who sent it. The request is handed on as it is
 * where that can be: a slow answer needs the one Bun knows.
 */
export async function withBodyLimit(
  request: Request,
  handle: (request: Request) => Response | Promise<Response>,
): Promise<Response> {
  const readable = await withinLimit(request)
  return readable ? handle(readable) : Response.json({ error: 'body over 1 MiB' }, { status: 413 })
}
