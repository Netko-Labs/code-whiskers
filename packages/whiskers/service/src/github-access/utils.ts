import { ACCESS_CACHE_MS, ACCESS_FRESH_MS, ACCESS_RETRY_MS } from './constants'
import type { AccessSnapshot } from './types'

/**
 * Asking costs a call per repository off the App's own rate limit, and anyone with a GitHub
 * account can sign in and ask, so not even `isFresh` gets past an answer that let nobody in.
 */
export function maxAgeOf(snapshot: AccessSnapshot, isFresh: boolean): number {
  if (!snapshot.isComplete || snapshot.organizations.length === 0) return ACCESS_RETRY_MS
  return isFresh ? ACCESS_FRESH_MS : ACCESS_CACHE_MS
}
