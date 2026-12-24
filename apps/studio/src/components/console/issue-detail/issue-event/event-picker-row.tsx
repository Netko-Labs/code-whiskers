import { DropdownMenuItem } from '@code-whiskers/ui/components/dropdown-menu'
import { cn } from '@code-whiskers/ui/lib/utils'
import { formatAge } from '@/shared/format-date'
import { shortRelease } from '../../shared/issue-lifecycle'
import { type EventPickerRowProps, stampOf } from '../lib'

/** When and where; its message only when it says something the issue's title does not. */
export function EventPickerRow({ issue, event, isCurrent, onPick }: EventPickerRowProps) {
  const { id, receivedAt, environment, release, message } = event
  const place = [environment, release && shortRelease(release)].filter(Boolean).join(' · ')

  return (
    <DropdownMenuItem
      aria-current={isCurrent || undefined}
      onClick={() => onPick(id)}
      className={cn('flex-col items-stretch gap-0', isCurrent && 'bg-surface-selected')}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-xs tabular-nums">{stampOf(receivedAt)}</span>
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
          {formatAge(receivedAt)}
        </span>
      </span>
      {place && <span className="truncate text-2xs text-muted-foreground">{place}</span>}
      {message !== issue.title && (
        <span className="truncate text-2xs text-muted-foreground">{message}</span>
      )}
    </DropdownMenuItem>
  )
}
