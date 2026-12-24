import { DataListFooter } from '@/components/shared/data-list'
import { countOf, formatInteger } from '@/components/shared/stats'
import { ISSUES_NOTE, type IssueListFooterProps, REGRESSIONS_NOTE } from './lib'

export function IssueListFooter({ kind, list }: IssueListFooterProps) {
  const note = kind === 'regressions' ? REGRESSIONS_NOTE : ISSUES_NOTE[list.params.status]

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
