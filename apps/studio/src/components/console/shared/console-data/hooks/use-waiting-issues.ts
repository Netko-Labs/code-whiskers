import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersIssuesQuery } from '@/integrations/whiskers'
import type { ConsoleScope } from '../../console-scope'
import { refreshEvery } from '../../failed-reads'
import type { WaitingIssues } from '../types'
import { answerOf, issuesOf, waitingBeyond } from '../utils'
import { CLOCK_REFRESH_MS, REGRESSED_ISSUE_QUERY, WAITING_ISSUE_QUERY } from '../values'

/**
 * The issues that wait for a person in this scope: a page of them, and how many more there are. Once
 * there are more, those that came back are asked for by themselves: new ones must not hide them.
 */
export function useWaitingIssues({ projectIds }: ConsoleScope): WaitingIssues {
  const query = useInfiniteQuery({
    ...whiskersIssuesQuery({ ...WAITING_ISSUE_QUERY, projectIds }),
    refetchInterval: refreshEvery(CLOCK_REFRESH_MS),
    retry: false,
  })
  const { data, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query
  const regressed = useInfiniteQuery({
    ...whiskersIssuesQuery({ ...REGRESSED_ISSUE_QUERY, projectIds }),
    enabled: hasNextPage,
    retry: false,
  })
  const back = hasNextPage && !regressed.isPlaceholderData ? regressed.data : undefined
  const hasRegressions = hasNextPage && (!back || regressed.hasNextPage)

  const rows = useMemo(() => issuesOf(data, back), [data, back])
  const count = useMemo(() => waitingBeyond(data, back), [data, back])
  const beyond = useMemo(
    () => ({
      count,
      hasRegressions,
      hasMore: hasNextPage && count !== 0,
      isLoading: isFetchingNextPage,
      isError: isFetchNextPageError,
      read: () => void fetchNextPage(),
    }),
    [count, hasRegressions, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage],
  )
  return { rows, beyond, source: answerOf(query, hasNextPage && count === null) }
}
