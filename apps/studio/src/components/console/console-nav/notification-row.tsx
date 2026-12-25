import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import type { NoteTarget, NotificationRowProps } from './lib'

function targetLink(target: NoteTarget, onClick: () => void) {
  if (target.kind === 'issue') {
    return (
      <Link to="/console/issues/$issueId" params={{ issueId: target.issueId }} onClick={onClick} />
    )
  }
  if (target.kind === 'review') {
    return (
      <Link
        to="/console/reviews/$reviewId"
        params={{ reviewId: target.reviewId }}
        onClick={onClick}
      />
    )
  }
  if (target.kind === 'rule') {
    return (
      <Link to="/console/alerts/$ruleId" params={{ ruleId: target.ruleId }} onClick={onClick} />
    )
  }
  // A scope kept from the page underneath would hide the item and select another one.
  return (
    <Link
      to="/console/triage/$bucket"
      params={{ bucket: target.bucket }}
      search={{ sel: target.itemId, scope: undefined }}
      onClick={onClick}
    />
  )
}

export function NotificationRow({ note, isUnread, onOpen }: NotificationRowProps) {
  return (
    <DataRow density="auto" className="items-start px-3" render={targetLink(note.target, onOpen)}>
      <DataRowLead className="h-5">
        <StateRing {...note.ring} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-3">
          {isUnread && <span className="sr-only">Unread: </span>}
          <span
            dir="auto"
            className={cn(
              'min-w-0 flex-1 truncate',
              isUnread ? 'font-medium' : 'text-muted-foreground',
            )}
          >
            {note.title}
          </span>
          <DataRowMeta>{formatAge(note.at)}</DataRowMeta>
        </span>
        <span className="truncate text-2xs text-muted-foreground">{note.reason}</span>
      </span>
    </DataRow>
  )
}
