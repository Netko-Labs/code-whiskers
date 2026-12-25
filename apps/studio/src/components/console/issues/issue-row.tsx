import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import {
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowTitle,
  GIVES_WAY,
} from '@/components/shared/data-list'
import { countOf, Sparkline } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import { stateNote } from '../shared/issue-lifecycle'
import { IssueCulprit } from '../shared/issue-ui'
import { issueRing } from '../shared/ring-state'
import { IssueAssignee } from './issue-assignee'
import { IssueRowSelect } from './issue-row-select'
import { COLUMN, countText, ISSUE_ID_ATTRIBUTE, type IssueRowProps, isLoud, usersText } from './lib'

/** What broke and where, how loud, since when, who has it: in that order, at any width. */
export function IssueRow({
  issue,
  project,
  assignee,
  isChecked,
  isSelecting,
  onToggle,
}: IssueRowProps) {
  const note = stateNote(issue, new Date())
  const where = [project, note].filter(Boolean).join(' · ')
  const ring = issueRing(issue)

  return (
    <DataRow
      density="auto"
      control={
        <IssueRowSelect
          issue={issue}
          isChecked={isChecked}
          isSelecting={isSelecting}
          onToggle={onToggle}
        />
      }
      className={cn(isChecked && 'bg-surface-selected')}
      render={
        <Link
          to="/console/issues/$issueId"
          params={{ issueId: issue.id }}
          {...{ [ISSUE_ID_ATTRIBUTE]: issue.id }}
        />
      }
    >
      <DataRowLead
        className={cn(
          '@max-2xl/list:group-hover/item:invisible',
          isSelecting && '@max-2xl/list:invisible',
        )}
      >
        <StateRing {...ring} label={note ? undefined : ring.label} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline gap-3">
          <DataRowTitle className={cn('flex-1', issue.status !== 'unresolved' && 'text-body')}>
            {issue.title}
          </DataRowTitle>
          <DataRowMeta className="@min-2xl/list:hidden">{formatAge(issue.lastSeen)}</DataRowMeta>
        </span>
        <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
          {issue.culprit && (
            <IssueCulprit culprit={issue.culprit} className={cn(GIVES_WAY, 'basis-16')} />
          )}
          {issue.culprit && where && <span aria-hidden>·</span>}
          <span className="min-w-0 max-w-[70%] truncate">{where}</span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-1.5 @min-2xl/list:hidden">
            {countOf(issue.eventCount, 'event')}
            <IssueAssignee assignee={assignee} size="xs" />
          </span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-4 self-center @max-2xl/list:hidden">
        <span className={COLUMN.trend}>
          <Sparkline
            variant="bars"
            values={issue.trend}
            width={84}
            height={20}
            tone={isLoud(issue) ? ring.tone : 'neutral'}
          />
        </span>
        <DataRowMeta className={cn(COLUMN.events, 'text-foreground')}>
          {countText(issue.eventCount)}
        </DataRowMeta>
        <DataRowMeta className={COLUMN.users}>{usersText(issue.userCount)}</DataRowMeta>
        <DataRowMeta className={COLUMN.lastSeen}>{formatAge(issue.lastSeen)}</DataRowMeta>
        <DataRowMeta className={COLUMN.firstSeen}>{formatAge(issue.firstSeen)}</DataRowMeta>
        <span className={COLUMN.assignee}>
          <IssueAssignee assignee={assignee} size="sm" />
        </span>
      </span>
    </DataRow>
  )
}
