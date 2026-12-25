import type { Query, QueryClient } from '@tanstack/react-query'
import { isQuestionRefused, isRefusal, type ResponseError } from '@/integrations/observability'
import type { ReadAnswer, ReadProgress, ReadState } from './types'

/** Waiting for a first answer, good or bad. A page that is opened again had one, and asks anew. */
export function isUnanswered({ isPending, errorUpdateCount }: ReadProgress): boolean {
  return isPending && errorUpdateCount === 0
}

/** Its last answer was a failure, also where the page is opened again and asks anew. */
export function hasFailed({ errorUpdatedAt, dataUpdatedAt }: ReadAnswer): boolean {
  return errorUpdatedAt > dataUpdatedAt
}

/**
 * A `refetchInterval` that keeps fresh what is on screen. Where nothing is, the outage watch asks
 * again, or the reader does: a message that stands is no reason to ask all day.
 */
export const refreshEvery =
  (ms: number | false) =>
  ({ state }: { state: ReadState }): number | false =>
    state.data !== undefined && ms

/** Its message is all there is of it. What was read earlier stays on screen, whatever comes next. */
export const isMissing = ({ state }: Query): boolean =>
  state.data === undefined && state.errorUpdateCount > 0

/**
 * The no that every failed read on screen heard. Null as soon as one of them has no answer at all:
 * that is what to say then. A question that was refused goes before a thing that is not there, which
 * its own part of the page says.
 */
export function refusalOf(queryClient: QueryClient): ResponseError | null {
  const failed = queryClient
    .getQueryCache()
    .findAll({ type: 'active', predicate: ({ state }) => state.status === 'error' })
  const refusals = failed.map(({ state }) => state.error).filter(isRefusal)
  if (refusals.length < failed.length) return null
  return refusals.find(isQuestionRefused) ?? refusals[0] ?? null
}

/** Asks again for whatever on the page did not load, and leaves alone what did. */
export function retryFailed(queryClient: QueryClient): Promise<void> {
  return queryClient.refetchQueries({
    type: 'active',
    predicate: ({ state }) => state.status === 'error',
  })
}
