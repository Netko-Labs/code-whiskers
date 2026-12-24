import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList } from '@/components/shared/data-list'
import { ErrorState, LoadNote } from '@/components/shared/empty-state'
import { IssueListEmpty } from './issue-list-empty'
import { IssueListFooter } from './issue-list-footer'
import { IssueListSkeleton } from './issue-list-skeleton'
import { IssueRow } from './issue-row'
import { type IssueListBodyProps, LIST_NAMES, useAssignees, useListEntry } from './lib'

const NOTE = 'border-border border-b px-gutter py-2.5'

export function IssueListBody({ kind, search, update, list, selection }: IssueListBodyProps) {
  const assignees = useAssignees()
  useListEntry()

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
        <LoadNote onRetry={list.retry} className={NOTE}>
          These issues may be out of date: the last refresh did not go through.
        </LoadNote>
      )}
      {assignees.isFailed && (
        <LoadNote onRetry={assignees.retry} className={NOTE}>
          Who has each issue did not load.
        </LoadNote>
      )}
      <DataList
        isDivided
        label={LIST_NAMES[kind]}
        className={cn(
          'border-rule-soft border-b transition-opacity duration-base',
          list.isStale && 'opacity-60',
        )}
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
