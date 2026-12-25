import { ReviewProviderError } from './providers'
import type { HttpFailure } from './types'

// Provider stalls and GitHub 5xx clear within minutes; a third failure is worth a human's look.
export const RETRY_DELAYS_MS = [30_000, 120_000]
// A usage limit that resets later than this is reported, not slept on: the review holds a slot.
export const MAX_RETRY_WAIT_MS = 15 * 60_000
// A malformed sample counts as transient too: cheap models emit unparseable JSON
// a few percent of the time, and a fresh sample almost always parses.
const TRANSIENT_ANSWER =
  /timed out|timeout|abort|\b(?:429|5\d\d)\b|overloaded|rate limit|no object generated|could not parse|did not match schema/i
const TIMED_OUT = /timed out|timeout|abort/i
const RETRY_BASE_MS = 1_500

const inWords = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error)

/** Whether asking a model the same thing again, a moment later, may go better. */
export const isWorthAsking = (error: unknown): boolean => TRANSIENT_ANSWER.test(inWords(error))

export const hasTimedOut = (error: unknown): boolean => TIMED_OUT.test(inWords(error))

/** Full jitter — four chunks retrying in lockstep would re-create the congestion. */
export function backoffMs(attempt: number): number {
  const ceiling = RETRY_BASE_MS * 2 ** (attempt - 1)
  return Math.round(ceiling * (0.5 + Math.random() * 0.5))
}

/**
 * Worth another attempt: no HTTP status (network, provider timeout), a timeout or rate limit, or
 * a 5xx. A 4xx from GitHub or the provider — gone, forbidden, invalid — fails the same way again.
 */
export function isTransient(error: unknown): boolean {
  if (error instanceof ReviewProviderError) return error.isTransient
  const { status, statusCode } = (error ?? {}) as HttpFailure
  const code = status ?? statusCode
  if (code === undefined) return true
  return code === 408 || code === 429 || code >= 500
}

/** How long to wait before attempt `attempt + 1`, or undefined when the review should fail now. */
export function retryDelayFor(
  error: unknown,
  attempt: number,
  now = Date.now(),
): number | undefined {
  const delay = RETRY_DELAYS_MS[attempt]
  if (delay === undefined || !isTransient(error)) return undefined
  if (!(error instanceof ReviewProviderError) || error.retryAtMs === undefined) return delay
  const wait = error.retryAtMs - now
  return wait > MAX_RETRY_WAIT_MS ? undefined : Math.max(delay, wait)
}
