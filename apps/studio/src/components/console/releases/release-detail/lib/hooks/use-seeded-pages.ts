import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { CursorPages } from '@/integrations/whiskers'
import type { CursorPage, SeededPages } from '../types'

/**
 * A list whose first page came with something else. Nothing is read until the reader asks for more;
 * from then on the whole list is one query, so a refetch never leaves a gap between two pages.
 */
export function useSeededPages<TPage extends CursorPage>(
  { queryKey, queryFn }: CursorPages<TPage>,
  first: TPage,
): SeededPages<TPage> {
  const [isAsked, setAsked] = useState(false)
  const queryClient = useQueryClient()
  const query = useInfiniteQuery({
    queryKey,
    queryFn,
    initialPageParam: null as string | null,
    getNextPageParam: (page: TPage) => page.nextCursor,
    enabled: isAsked,
    retry: false,
  })
  const pages = (isAsked && query.data?.pages) || [first]

  return {
    pages,
    hasMore: pages.at(-1)?.nextCursor != null,
    isLoading: query.isFetchingNextPage,
    isError: query.isFetchNextPageError,
    showMore: () => {
      if (!isAsked) {
        queryClient.setQueryData(queryKey, { pages: [first], pageParams: [null] })
        setAsked(true)
      }
      void query.fetchNextPage()
    },
  }
}
