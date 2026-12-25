import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList } from '@/components/shared/data-list'
import { ErrorState, LoadNote } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { IssueListEmpty } from './issue-list-empty'
import { IssueListFooter } from './issue-list-footer'
import { IssueListSkeleton } from './issue-list-skeleton'
import { IssueRow } from './issue-row'
import { type IssueListBodyProps, LIST_NAMES, useAssignees } from './lib'

export function IssueListBody({ kind, search, update, list, selection }: IssueListBodyProps) {
  const assignees = useAssignees()
  useMinute()

  if (list.view === 'loading') return <IssueListSkeleton />
  if (list.view === 'failed') {
    return <ErrorState title={`${LIST_NAMES[kind]} did not load`} onRetry={list.retry} />
  }
  if (list.view !== 'rows') {
    return <IssueListEmpty kind={kind} search={search} update={update} list={list} />
  }

  return (
    <>
      {list.isRefreshFailed && (
        <LoadNote isStrip onRetry={list.retry}>
          These issues may be out of date: the last refresh did not go through.
        </LoadNote>
      )}
      {assignees.isFailed && (
        <LoadNote isStrip onRetry={assignees.retry}>
          Who has each issue did not load.
        </LoadNote>
      )}
      <DataList
        label={LIST_NAMES[kind]}
        className={cn('transition-opacity duration-base', list.isStale && 'opacity-60')}
      >
        {list.rows.map((issue) => (
          <IssueRow
            key={issue.id}
            issue={issue}
            project={list.projectNames.get(issue.projectId)}
            assignee={assignees.assigneeOf(issue)}
            isChecked={selection.ids.has(issue.id)}
            isSelecting={selection.isSelecting}
            onToggle={selection.toggle}
          />
        ))}
      </DataList>
      <IssueListFooter kind={kind} list={list} />
      {selection.isSelecting && <div aria-hidden className="h-16 shrink-0" />}
    </>
  )
}
