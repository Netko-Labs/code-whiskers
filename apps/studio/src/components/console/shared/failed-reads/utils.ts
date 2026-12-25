import type { QueryClient } from '@tanstack/react-query'
import type { ReadAnswer, ReadProgress, ReadState } from './types'

/**
 * Waiting for a first answer, good or bad. Whatever mounts and reads the same thing tries a failed
 * read again and turns it pending: a page that waited for that would take itself down, for ever.
 */
export function isUnanswered({ isPending, errorUpdateCount }: ReadProgress): boolean {
  return isPending && errorUpdateCount === 0
}

/** Its last answer was a failure. `isError` forgets that for as long as the read is tried again. */
export function hasFailed({ errorUpdatedAt, dataUpdatedAt }: ReadAnswer): boolean {
  return errorUpdatedAt > dataUpdatedAt
}

/**
 * A `refetchInterval` that keeps fresh what is on screen. Where nothing is, every try would swap the
 * message for a skeleton: the outage watch asks again there, or the reader does.
 */
export const refreshEvery =
  (ms: number | false) =>
  ({ state }: { state: ReadState }): number | false =>
    state.data !== undefined && ms

/** Asks again for whatever on the page did not load, and leaves alone what did. */
export function retryFailed(queryClient: QueryClient): Promise<void> {
  return queryClient.refetchQueries({
    type: 'active',
    predicate: ({ state }) => state.status === 'error',
  })
}
