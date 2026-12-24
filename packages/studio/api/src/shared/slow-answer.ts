import { SLOW_ANSWER_SECONDS } from './constants'
import type { ServedRequest } from './types'

/**
 * For routes that wait on GitHub, a model or a review: Bun closes a connection that has carried
 * nothing for ten seconds, also while the handler is still working. Call it once the caller is
 * known, so nobody else can hold a connection open for minutes.
 */
export function allowSlowAnswer(request: ServedRequest): void {
  request.runtime?.bun?.server?.timeout(request, SLOW_ANSWER_SECONDS)
}
