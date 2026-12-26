import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  hasInstanceAccess,
  verifyApiKey,
  WHISKERS_REFUSED_TOKEN,
} from '@code-whiskers/studio-service'
import { answerWithin, waitingOf } from './answer-limit'
import { apiKeyOf } from './api-key'
import { FORWARDED_BODY_MS, KEY_ONLY_READS, KEY_UNKNOWN, KEY_WANTED } from './constants'
import { forwardedBody } from './forwarded-body'
import { inTurn } from './in-turn'
import { withRoomFor } from './long-bodies'
import { noAccessResponse } from './no-access'
import { NotForwarded } from './not-forwarded'
import { FORBIDDEN_ORIGIN, isForeignWrite } from './origin-guard'
import { signedInCaller } from './session'
import { allowSlowAnswer } from './slow-answer'
import { tellSparingly } from './told-sparingly'

const logger = createLogger('whiskers-proxy')

const READER_GONE = 'the reader went away'
const HOP_BY_HOP = ['host', 'connection', 'content-length', 'transfer-encoding']

/**
 * Studio owns the public hostname; whiskers is a worker on the internal
 * network. Requests are handed over byte-for-byte so whiskers can still verify
 * GitHub's HMAC and Sentry's auth header against the original body. `replaced`
 * headers are the exception: a value takes the caller's place, `null` drops it.
 */
export async function forwardToWhiskers(
  request: Request,
  replaced: Record<string, string | null> = {},
): Promise<Response> {
  const incoming = new URL(request.url)
  // Set apart, because a path may start with "//" and would then be read as a host.
  const target = new URL(studioEnvConfig.whiskers.url)
  target.pathname = incoming.pathname
  target.search = incoming.search
  const headers = new Headers(request.headers)
  for (const name of [...HOP_BY_HOP, ...Object.keys(replaced)]) headers.delete(name)
  for (const [name, value] of Object.entries(replaced)) if (value) headers.set(name, value)
  headers.set('x-forwarded-host', incoming.host)
  headers.set('x-forwarded-proto', incoming.protocol.replace(':', ''))

  return send(request, target, headers).catch((thrown) => {
    const { method, signal } = request
    const error = method === 'GET' && signal.aborted ? new NotForwarded(499, READER_GONE) : thrown
    return error instanceof NotForwarded
      ? refused(error, method, incoming.pathname)
      : whiskersAway(error, incoming.pathname)
  })
}

async function send(request: Request, target: URL, headers: Headers): Promise<Response> {
  const { method, signal: here } = request
  const arrived = await forwardedBody(request)
  const { body } = arrived
  const { waitMs, line } = waitingOf(request)
  const passOn = () =>
    answerWithin(arrived.isLong ? waitMs + FORWARDED_BODY_MS : waitMs, (limit) => {
      // A question ends with whoever asked it. What somebody sent is passed on in any case.
      const signal = method === 'GET' ? AbortSignal.any([limit, here]) : limit
      const ask = () => fetch(target, { method, headers, body, redirect: 'manual', signal })
      // One that still arrives may take minutes, and has a room of its own.
      if (!line || arrived.isLong) return ask()
      return inTurn(line, arrived.body?.byteLength ?? 0, signal, ask)
    })
  const answer = arrived.isLong ? await withRoomFor(arrived.bytes, passOn) : await passOn()
  if (line === 'github' && answer.status === 401) unsigned(target.pathname)
  return answer
}

/** `webhooks`, `api`, `otlp` or `v1`: a push that is lost is told, however many events are. */
const doorOf = (path: string) => path.split('/', 2)[1]

/** The worker turns these down without a word. */
const unsigned = (path: string): void =>
  tellSparingly('unsigned', (times) =>
    logger.warn({ path, times }, 'webhook with a wrong signature'),
  )

/** 499 is what nginx writes down for a sender who went away: nobody is refused, or hears it. */
function refused({ status, message }: NotForwarded, method: string, path: string): Response {
  const told = { method, path, status, refusal: message }
  if (status === 499) logger.info({ path }, message)
  else {
    tellSparingly(`${message}, ${doorOf(path)}`, (times) =>
      logger.warn({ ...told, times }, 'request refused'),
    )
  }
  return Response.json({ error: message }, { status })
}

/**
 * OpenTelemetry exporters send a batch again after a 503 and drop it after a 500. No Retry-After: a
 * Sentry SDK takes one as a rate limit and drops every event until then.
 */
function whiskersAway(error: unknown, path: string): Response {
  tellSparingly(`away, ${doorOf(path)}`, (times) =>
    logger.warn({ err: error, path, times }, 'whiskers unreachable'),
  )
  return Response.json({ error: 'whiskers is not answering' }, { status: 503 })
}

async function callerOf(request: Request): Promise<string | null> {
  const key = apiKeyOf(request)
  // API keys read; creating anything takes a person at a browser.
  if (key) return request.method === 'GET' ? await verifyApiKey(key) : null
  return (await signedInCaller(request.headers))?.user.id ?? null
}

/** For whoever reads the answer in a terminal: the console has its own sentence for a 401. */
function refusalOf(request: Request): string {
  if (!apiKeyOf(request)) return KEY_WANTED
  return request.method === 'GET' ? KEY_UNKNOWN : KEY_ONLY_READS
}

/**
 * `/v1` returns review findings (which quote private code) and error events, so it is never
 * forwarded anonymously: a browser session or a `cw_` API key. The caller's own credentials stay
 * here; the worker gets the token that says studio let them in.
 */
export async function forwardSignedInToWhiskers(request: Request): Promise<Response> {
  if (isForeignWrite(request)) return Response.json({ error: FORBIDDEN_ORIGIN }, { status: 403 })
  const userId = await callerOf(request)
  if (!userId) return Response.json({ error: refusalOf(request) }, { status: 401 })
  if (!(await hasInstanceAccess(userId))) return noAccessResponse()
  allowSlowAnswer(request)

  // Rebuilding the Request in Bun keeps its authorization header, so the swap happens where the
  // outgoing headers are built.
  const { internalToken } = studioEnvConfig.whiskers
  const response = await forwardToWhiskers(request, {
    cookie: null,
    authorization: internalToken ? `Bearer ${internalToken}` : null,
  })
  if (response.status !== 401) return response
  // Passed on as it is, a 401 would tell the caller that their own key or session is bad.
  logger.error({ path: new URL(request.url).pathname }, WHISKERS_REFUSED_TOKEN)
  return Response.json({ error: WHISKERS_REFUSED_TOKEN }, { status: 502 })
}
