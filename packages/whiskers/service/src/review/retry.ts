import { httpStatusOf } from '../shared/errors'
import { isQuotaSpent } from './github'
import { ReviewProviderError } from './providers'

// Provider stalls and GitHub 5xx clear within minutes; a third failure is worth a human's look.
export const RETRY_DELAYS_MS = [30_000, 120_000]
// What was read is paid for, so GitHub gets longer to take it.
export const TELL_DELAYS_MS = [30_000, 120_000, 300_000, 600_000]
// A usage limit that resets later than this is reported, not slept on: the review holds a slot.
const MAX_RETRY_WAIT_MS = 15 * 60_000
// A malformed sample counts as transient too: cheap models emit unparseable JSON
// a few percent of the time, and a fresh sample almost always parses.
const TRANSIENT_ANSWER =
  /timed out|timeout|abort|\b(?:429|5\d\d)\b|overloaded|rate limit|no object generated|could not parse|did not match schema/i
const TIMED_OUT = /timed out|timeout|abort/i
const RETRY_BASE_MS = 1_500

/** Whether asking a model the same thing again, a moment later, may go better. */
export const isWorthAsking = (error: unknown): boolean => TRANSIENT_ANSWER.test(String(error))

export const hasTimedOut = (error: unknown): boolean => TIMED_OUT.test(String(error))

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
  if (isQuotaSpent(error)) return true
  const status = httpStatusOf(error)
  if (status === undefined) return true
  return status === 408 || status === 429 || status >= 500
}

/** How long to wait before attempt `attempt + 1`, or undefined when the review should fail now. */
export function retryDelayFor(
  error: unknown,
  attempt: number,
  now = Date.now(),
  delays = RETRY_DELAYS_MS,
): number | undefined {
  const delay = delays[attempt]
  if (delay === undefined || !isTransient(error)) return undefined
  if (!(error instanceof ReviewProviderError) || error.retryAtMs === undefined) return delay
  const wait = error.retryAtMs - now
  return wait > MAX_RETRY_WAIT_MS ? undefined : Math.max(delay, wait)
}
