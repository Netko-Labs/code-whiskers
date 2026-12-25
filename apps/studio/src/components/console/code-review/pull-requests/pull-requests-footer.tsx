import { DataListFooter } from '@/components/shared/data-list'
import { countOf, formatInteger } from '@/components/shared/stats'
import { LIST_NOTE, type PullRequestsFooterProps } from './lib'

export function PullRequestsFooter({ list }: PullRequestsFooterProps) {
  return (
    <DataListFooter
      more={
        list.hasMore && {
          noun: 'pull requests',
          isLoading: list.isLoadingMore,
          isError: list.isLoadMoreFailed,
          onMore: list.loadMore,
        }
      }
    >
      {list.hasMore
        ? `${formatInteger(list.rows.length)} of ${countOf(list.total, 'pull request')}`
        : LIST_NOTE[list.state]}
    </DataListFooter>
  )
}
