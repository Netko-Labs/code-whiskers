import type { Query, QueryClient } from '@tanstack/react-query'
import { RECHECK_MS } from './constants'
import type { Refresher } from './types'

/** Milliseconds until this query may be read again; nobody is looking at an inactive one. */
function waitOf(query: Query): number {
  if (!query.isActive()) return 0
  if (query.state.fetchStatus === 'fetching') return RECHECK_MS
  const every = query.meta?.refreshEveryMs
  if (typeof every !== 'number') return 0
  return Math.max(0, query.state.dataUpdatedAt + every - Date.now())
}

/**
 * Reads a query again when a change is announced, but never while it is still answering: under a
 * steady stream of announcements a slow one would be restarted forever and the page would freeze.
 * Expensive queries ask for less with `meta.refreshEveryMs`. The last change always gets its read.
 */
export function createRefresher(queryClient: QueryClient): Refresher {
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  const refresh = (query: Query): void => {
    if (timers.has(query.queryHash)) return
    const wait = waitOf(query)
    if (wait === 0) {
      void queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true })
      return
    }
    const timer = setTimeout(() => {
      timers.delete(query.queryHash)
      refresh(query)
    }, wait)
    timers.set(query.queryHash, timer)
  }

  return {
    refresh: (queryKey) => {
      for (const query of queryClient.getQueryCache().findAll({ queryKey })) refresh(query)
    },
    stop: () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    },
  }
}
