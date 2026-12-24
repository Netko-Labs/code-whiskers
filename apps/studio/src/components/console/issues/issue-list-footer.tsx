import { Button } from '@code-whiskers/ui/components/button'
import { formatInteger } from '@/components/shared/stats'
import { ISSUES_NOTE, type IssueListFooterProps, REGRESSIONS_NOTE } from './lib'

export function IssueListFooter({ kind, list }: IssueListFooterProps) {
  const note = kind === 'regressions' ? REGRESSIONS_NOTE : ISSUES_NOTE[list.params.status]

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-gutter py-3 text-2xs text-faint">
      {list.hasMore ? (
        <>
          <Button
            variant="outline"
            size="xs"
            disabled={list.isLoadingMore}
            onClick={list.loadMore}
            className="text-foreground"
          >
            {list.isLoadingMore ? 'Loading…' : list.isLoadMoreFailed ? 'Try again' : 'Load more'}
          </Button>
          <span role={list.isLoadMoreFailed ? 'alert' : undefined}>
            {list.isLoadMoreFailed
              ? 'The next issues did not load.'
              : `${formatInteger(list.rows.length)} of ${formatInteger(list.total)} shown`}
          </span>
        </>
      ) : (
        <span>{note}</span>
      )}
    </div>
  )
}
