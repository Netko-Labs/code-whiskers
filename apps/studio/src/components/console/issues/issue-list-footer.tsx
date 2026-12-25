import { DataListFooter } from '@/components/shared/data-list'
import { countOf, formatInteger } from '@/components/shared/stats'
import { type IssueListFooterProps, listNote } from './lib'

export function IssueListFooter({ kind, list }: IssueListFooterProps) {
  const note = listNote(kind, list.params)
  if (!list.hasMore && !note) return null

  return (
    <DataListFooter
      more={
        list.hasMore && {
          noun: 'issues',
          isLoading: list.isLoadingMore,
          isError: list.isLoadMoreFailed,
          onMore: list.loadMore,
        }
      }
    >
      {list.hasMore
        ? `${formatInteger(list.rows.length)} of ${countOf(list.total, 'issue')}`
        : note}
    </DataListFooter>
  )
}
