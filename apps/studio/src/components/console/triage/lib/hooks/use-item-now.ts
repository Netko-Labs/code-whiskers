import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../../shared/console-model'
import { itemNow } from '../utils'

/**
 * The list drops a pull request that was merged or closed, and what is open beside it stays open. Its
 * review, which the pane reads anyway, knows what became of it.
 */
export function useItemNow(item: ConsoleItem): ConsoleItem {
  const { pull, sourceId } = item
  const { data } = useQuery({
    ...whiskersPullRequestReviewsQuery(sourceId ?? ''),
    enabled: !!pull && !!sourceId,
  })
  const state = data?.pull?.state
  return useMemo(() => itemNow(item, state), [item, state])
}
