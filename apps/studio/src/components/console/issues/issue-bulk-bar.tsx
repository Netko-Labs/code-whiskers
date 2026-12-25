import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import {
  IconArchive,
  IconArrowBackUp,
  IconCheck,
  IconClock,
  IconUser,
  IconX,
} from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { AssignMenu } from '../shared/assign-menu'
import { IssueArchiveMenu, IssueResolveMenu, IssueSnoozeMenu } from '../shared/issue-ui'
import { useConsoleStore } from '../use-console-store'
import { type IssueBulkBarProps, SELECT_ALL_LIMIT, useBackToRow, useBulkActions } from './lib'

const LABEL = 'max-md:sr-only'

/** What can be done to the picked issues; an action none of them needs stays away. */
export function IssueBulkBar({ issues, list, selection }: IssueBulkBarProps) {
  const bulk = useBulkActions(issues, list, selection)
  const hasToast = useConsoleStore((s) => s.toast !== null)
  const reach = Math.min(list.total, SELECT_ALL_LIMIT)
  useBackToRow(issues.length)

  return (
    <section
      aria-label="Selected issues"
      className={cn(
        '-translate-x-1/2 absolute left-1/2 z-10 flex animate-enter-up items-center gap-0.5 whitespace-nowrap rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-overlay transition-[bottom] duration-base',
        hasToast ? 'bottom-18' : 'bottom-5',
      )}
    >
      <span role="status" className="px-2 font-medium text-ui tabular-nums">
        {formatInteger(issues.length)} selected
      </span>
      {issues.length < reach && (
        <Button
          variant="ghost"
          size="sm"
          disabled={bulk.isLoadingAll}
          onClick={() => void bulk.selectAll()}
          className="text-muted-foreground"
        >
          {bulk.isLoadingAll ? (
            'Loading…'
          ) : (
            <span>
              <span className={LABEL}>Select </span>
              <span className="max-md:capitalize">{reach < list.total ? 'first' : 'all'}</span>{' '}
              {formatInteger(reach)}
              {reach < list.total && <span className={LABEL}> of {formatInteger(list.total)}</span>}
            </span>
          )}
        </Button>
      )}
      <span aria-hidden className="mx-1 h-4 w-px bg-border" />
      {bulk.targets.resolve.length > 0 && (
        <IssueResolveMenu
          align="start"
          onSelect={bulk.resolve}
          trigger={
            <Button variant="ghost" size="sm">
              <IconCheck stroke={1.75} />
              <span className={LABEL}>Resolve</span>
            </Button>
          }
        />
      )}
      {bulk.targets.archive.length > 0 && (
        <>
          <IssueSnoozeMenu
            {...bulk.menuProps('snooze')}
            align="start"
            onSelect={bulk.archive}
            trigger={
              <Button variant="ghost" size="sm">
                <IconClock stroke={1.75} />
                <span className={LABEL}>Snooze</span>
              </Button>
            }
          />
          <IssueArchiveMenu
            {...bulk.menuProps('archive')}
            align="start"
            onSelect={bulk.archive}
            trigger={
              <Button variant="ghost" size="sm">
                <IconArchive stroke={1.75} />
                <span className={LABEL}>Archive</span>
              </Button>
            }
          />
        </>
      )}
      {bulk.targets.reopen.length > 0 && (
        <Button variant="ghost" size="sm" onClick={bulk.reopen}>
          <IconArrowBackUp stroke={1.75} />
          <span className={LABEL}>Reopen</span>
        </Button>
      )}
      <AssignMenu
        {...bulk.assignee}
        {...bulk.menuProps('assign')}
        onAssign={bulk.assign}
        trigger={
          <Button variant="ghost" size="sm" aria-label="Assign">
            <IconUser stroke={1.75} />
            <span className={LABEL}>Assign</span>
          </Button>
        }
      />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Clear the selection"
        onClick={selection.clear}
      >
        <IconX stroke={1.75} />
      </Button>
    </section>
  )
}
