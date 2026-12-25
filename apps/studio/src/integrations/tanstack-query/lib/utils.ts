import type { Query, QueryCache } from '@tanstack/react-query'

/**
 * A read with nothing to show turns pending each time it is asked again, and its page would swap the
 * message for a skeleton and back. While it is on screen it has failed until it answers; for a page
 * that is opened again it starts over.
 */
export function keepFailures(queryCache: QueryCache): void {
  const failures = new WeakMap<Query, Error>()

  queryCache.subscribe((event) => {
    const { query } = event
    if (event.type !== 'updated') {
      if (!query.isActive()) failures.delete(query)
      return
    }
    const { status, error } = query.state
    const failure = failures.get(query)
    if (event.action.type === 'fetch' && status === 'pending' && failure) {
      query.setState({ status: 'error', error: failure })
    } else if (status === 'error' && query.isActive()) {
      failures.set(query, error)
    } else {
      failures.delete(query)
    }
  })
}
