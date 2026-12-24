import { useInfiniteQuery } from '@tanstack/react-query'
import { whiskersIssueEventsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { IssueEventsState } from '../types'
import { readStatusOf } from '../utils'

/** Every stored event, a page at a time, read only once the picker opens. */
export function useIssueEvents(issueId: string, isOpen: boolean): IssueEventsState {
  const query = useInfiniteQuery({
    ...whiskersIssueEventsQuery(issueId),
    enabled: isOpen,
    retry: false,
  })
  const pages = query.data?.pages ?? []
  const status = readStatusOf(query)

  return {
    events: pages.flatMap((page) => page.events),
    total: pages.at(-1)?.total ?? null,
    status: status === 'missing' ? 'failed' : status,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    isMoreFailed: query.isFetchNextPageError,
    loadMore: () => void query.fetchNextPage(),
    retry: useRetryFailed(),
  }
}
