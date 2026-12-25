import { createLogger } from '@code-whiskers/logger'
import { clip } from '@code-whiskers/studio-domain'
import { publicAddressesOf } from './address-guard'
import {
  ANSWER_MAX,
  ANSWER_READ_MAX,
  DELIVERY_ATTEMPTS,
  DELIVERY_TIMEOUT_MS,
  RETRY_AFTER_MAX_MS,
  RETRY_DELAYS_MS,
} from './constants'
import { DeliveryError } from './delivery-error'
import { authorizationOf, firstToConnect, hostOf, urlAt } from './dial'
import { payloadFor } from './payload'
import type { Notice, SendOptions, SendOutcome } from './types'

const logger = createLogger('studio-delivery')

/** Seconds or a date, as HTTP allows; null when the service did not say. */
export function retryAfterOf(header: string | null, now = Date.now()): number | null {
  if (!header?.trim()) return null
  const seconds = Number(header)
  const wait = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(header) - now
  return Number.isNaN(wait) ? null : Math.max(0, wait)
}

async function startOf(response: Response): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  while (text.length < ANSWER_READ_MAX) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  await reader.cancel()
  return text
}

/** Slack answers in a word, Discord in `{ message }`; a proxy's HTML page says nothing useful. */
function reasonIn(answer: string): string {
  try {
    const body: unknown = JSON.parse(answer)
    if (typeof body !== 'object' || body === null) return ''
    const reason = 'message' in body ? body.message : 'error' in body ? body.error : null
    return typeof reason === 'string' ? reason : ''
  } catch {
    return answer.trimStart().startsWith('<') ? '' : answer
  }
}

/** The service's own words, without the webhook URL: its path and its query are the secret. */
async function refusalOf(response: Response, url: string): Promise<string> {
  const { pathname, search } = new URL(url)
  const secrets = [url, pathname + search, pathname, search.slice(1)].filter(
    ({ length }) => length > 1,
  )
  const said = secrets.reduce(
    (text, secret) => text.replaceAll(secret, '…'),
    reasonIn(await startOf(response).catch(() => '')),
  )
  const reason = clip(said.replace(/\s+/g, ' '), ANSWER_MAX)
  return `answered ${response.status}${reason && `: ${reason}`}`
}

const isTimeout = (error: unknown) => error instanceof Error && error.name === 'TimeoutError'

export async function postNotice(kind: string, url: string, notice: Notice): Promise<void> {
  const addresses = await publicAddressesOf(url)
  const signal = AbortSignal.timeout(DELIVERY_TIMEOUT_MS)
  const address = await firstToConnect(url, addresses)
  const response = await fetch(urlAt(url, address), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: new URL(url).host,
      ...authorizationOf(url),
    },
    // For the certificate: the URL holds an address, and from Bun 1.5 on `Host` does not count.
    tls: { serverName: hostOf(url) },
    body: JSON.stringify(payloadFor(kind, notice)),
    signal,
    // Never followed: the next address would skip the check above.
    redirect: 'manual',
  }).catch((error: unknown) => {
    throw new DeliveryError(
      isTimeout(error)
        ? `did not answer within ${DELIVERY_TIMEOUT_MS / 1_000} s`
        : 'could not be reached',
      { isRetryable: true },
    )
  })
  if (response.ok) {
    await response.body?.cancel().catch(() => undefined)
    return
  }
  throw new DeliveryError(await refusalOf(response, url), {
    isRetryable: response.status === 429 || response.status >= 500,
    retryAfterMs: retryAfterOf(response.headers.get('retry-after')),
  })
}

/** Spread out: alerts a rate limit refused together would only be refused together again. */
function delayBefore(attempt: number, error: DeliveryError, maxAttempts: number): number | null {
  const asked = error.retryAfterMs ?? 0
  if (!error.isRetryable || attempt >= maxAttempts || asked > RETRY_AFTER_MAX_MS) return null
  const own = RETRY_DELAYS_MS[attempt - 1] ?? 0
  return Math.max(asked, own) + Math.random() * own
}

/** Trouble on this side, such as a database that does not answer, usually passes too. */
function asDeliveryError(error: unknown): DeliveryError {
  if (error instanceof DeliveryError) return error
  logger.error({ err: error }, 'delivery broke off')
  return new DeliveryError('could not be sent', { isRetryable: true })
}

/** A few tries over about a minute: enough for a rate limit or a restart on the other side. */
export async function sendWithRetries(
  send: () => Promise<void>,
  { maxAttempts = DELIVERY_ATTEMPTS, onRetry, isDue, wait = Bun.sleep }: SendOptions = {},
): Promise<SendOutcome> {
  let last: SendOutcome | undefined
  for (let attempts = 1; ; attempts += 1) {
    try {
      if (last && isDue && !(await isDue())) return last
      await send()
      return { isDelivered: true, attempts, error: null }
    } catch (thrown) {
      const error = asDeliveryError(thrown)
      last = { isDelivered: false, attempts, error: error.message }
      const delay = delayBefore(attempts, error, maxAttempts)
      if (delay === null) return last
      onRetry?.(attempts, error.message)
      await wait(delay)
    }
  }
}
