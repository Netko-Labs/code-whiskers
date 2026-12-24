import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useRealtimeFallback } from '@/integrations/realtime'
import { whiskersLogsQuery, whiskersOlderLogsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../../shared/failed-reads'
import { type LogsExplorerState, TAIL_FALLBACK_MS } from '../../../lib'
import type { LogTail } from '../types'
import { isFullPage, nextTail, startTail, waitingLines, withOlder, withToggled } from '../utils'
import { useAwayFromTop } from './use-away-from-top'

/**
 * The newest lines, followed while the reader is at the top, and older ones on request. Asks on a
 * timer when the socket cannot say that something arrived, and after a read that failed; not while
 * there is nothing on screen, where every try would swap the message for a skeleton.
 */
export function useLogTail({ filter, window, isLive }: LogsExplorerState): LogTail {
  const { topRef, isAway } = useAwayFromTop()
  const fallbackMs = useRealtimeFallback(TAIL_FALLBACK_MS)
  const retry = useRetryFailed()
  const newest = useQuery({
    ...whiskersLogsQuery(filter, window),
    retry: false,
    refetchInterval: ({ state }) =>
      isLive &&
      state.data !== undefined &&
      (state.status === 'error' ? TAIL_FALLBACK_MS : fallbackMs),
  })
  const filterKey = JSON.stringify(filter)
  const [state, setState] = useState(() => startTail(filterKey, window))
  const isSettled = !newest.isPlaceholderData
  const tail = nextTail(state, { filterKey, window, lines: newest.data, isSettled, isAway })
  if (tail !== state) setState(tail)

  const older = useInfiniteQuery({
    ...whiskersOlderLogsQuery(filter, tail.readWindow, tail.before),
    retry: false,
  })
  const { filterKey: shownFilter, readWindow } = tail

  // biome-ignore lint/correctness/useExhaustiveDependencies: another filter or window is another list, read from its top
  useEffect(() => {
    if (isAway) topRef.current?.scrollIntoView({ block: 'end' })
  }, [topRef, shownFilter, readWindow])

  const newestLines = tail.held ?? newest.data ?? []
  const isEmptyPlaceholder = !isSettled && newestLines.length === 0
  const isOlderAsked = tail.before !== undefined

  return {
    topRef,
    lines: [...newestLines, ...(older.data?.pages.flat() ?? [])],
    waiting: waitingLines(tail, isSettled ? newest.data : undefined),
    seenId: tail.seenId ?? Number.POSITIVE_INFINITY,
    openIds: tail.openIds,
    isPending: !tail.held && (newest.isPending || isEmptyPlaceholder),
    isError: newest.isError && newestLines.length === 0,
    isBehind: isLive && newest.isError && newestLines.length > 0,
    isStale: !isSettled && !tail.held,
    isFollowing: isLive && !tail.held,
    isAway,
    older: {
      hasMore: isOlderAsked ? older.hasNextPage || older.isPending : isFullPage(newestLines),
      isLoading: isOlderAsked && older.isFetching,
      isError: isOlderAsked && older.isError,
      load: () => {
        if (!isOlderAsked) setState(withOlder(tail, newestLines))
        else if (older.data) void older.fetchNextPage()
        else void older.refetch()
      },
    },
    toggle: (id) => setState((current) => withToggled(current, id)),
    showNewest: () => {
      setState((current) => ({ ...current, held: null, before: undefined, openIds: new Set() }))
      topRef.current?.scrollIntoView({ block: 'end' })
    },
    retry,
  }
}
