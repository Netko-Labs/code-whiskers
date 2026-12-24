import { ACCESS_CACHE_MS, ACCESS_FRESH_MS, ACCESS_RETRY_MS } from './constants'
import type { RecentAnswer } from './types'

/**
 * Asking costs a call per repository off the App's own rate limit, and anyone with a GitHub
 * account can sign in and ask, so not even `isFresh` gets past an answer that let nobody in. With
 * no installation to ask it was a single call, and whoever waits is probably installing the App.
 */
export function maxAgeOf(
  { value, installationsAsked }: Omit<RecentAnswer, 'at'>,
  isFresh: boolean,
): number {
  if (installationsAsked === 0) return ACCESS_FRESH_MS
  if (!value.isComplete || value.organizations.length === 0) return ACCESS_RETRY_MS
  return isFresh ? ACCESS_FRESH_MS : ACCESS_CACHE_MS
}
