import { httpStatusOf, messageOf } from '../shared/errors'
import {
  ACCESS_CACHE_MS,
  ACCESS_FRESH_MS,
  ACCESS_INSTALLING_MS,
  ACCESS_RETRY_MS,
} from './constants'
import type { RecentAnswer } from './types'

/**
 * Asking costs a call per repository off the App's own rate limit, and anyone with a GitHub
 * account can sign in and ask, so not even `isFresh` gets past an answer that let nobody in. With
 * no installation to ask it was a single call, so that one is asked again within seconds.
 */
export function maxAgeOf(
  { value, installationsAsked }: Omit<RecentAnswer, 'at'>,
  isFresh: boolean,
): number {
  if (installationsAsked === 0) return isFresh ? ACCESS_INSTALLING_MS : ACCESS_FRESH_MS
  if (!value.isComplete || value.organizations.length === 0) return ACCESS_RETRY_MS
  return isFresh ? ACCESS_FRESH_MS : ACCESS_CACHE_MS
}

/** GitHub's answers to an id no App has and to a key that is not that App's. */
export function isAppRefusal(error: unknown): boolean {
  const status = httpStatusOf(error)
  return status === 401 || (status === 404 && /integration not found/i.test(messageOf(error)))
}
