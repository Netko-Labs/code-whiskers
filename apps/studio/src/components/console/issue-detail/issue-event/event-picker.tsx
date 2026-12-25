import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconChevronDown } from '@tabler/icons-react'
import { useState } from 'react'
import { useRetryState } from '@/components/shared/empty-state'
import { formatInteger } from '@/components/shared/stats'
import { type EventPickerProps, storedNote, useIssueEvents } from '../lib'
import { EventPickerRow } from './event-picker-row'

/** Reaches every stored event: both ends at once, the rest a page at a time. */
export function EventPicker({ issue, currentId, onPick }: EventPickerProps) {
  const [isOpen, setOpen] = useState(false)
  const list = useIssueEvents(issue.id, isOpen)
  const { events, total, status } = list
  const { label: retryLabel } = useRetryState()

  return (
    <DropdownMenu open={isOpen} onOpenChange={setOpen}>
      <DropdownMenuTrigger render={<Button variant="outline" size="xs" />}>
        All events
        <IconChevronDown data-icon="inline-end" stroke={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="max-h-[min(--spacing(80),var(--available-height))] w-80"
      >
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onPick(null)}>Latest event</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onPick('oldest')}>Oldest event</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {status === 'pending' && 'Loading events…'}
            {status === 'failed' && 'The events did not load'}
            {status === 'ready' && storedNote(total ?? events.length, issue.eventCount)}
          </DropdownMenuLabel>
          {status === 'failed' && (
            <DropdownMenuItem closeOnClick={false} onClick={list.retry}>
              {retryLabel}
            </DropdownMenuItem>
          )}
          {events.map((event) => (
            <EventPickerRow
              key={event.id}
              issue={issue}
              event={event}
              isCurrent={event.id === currentId}
              onPick={onPick}
            />
          ))}
          {list.hasMore && (
            <DropdownMenuItem
              closeOnClick={false}
              disabled={list.isLoadingMore}
              onClick={list.loadMore}
              className="justify-between"
            >
              {list.isLoadingMore && 'Loading…'}
              {!list.isLoadingMore && (list.isMoreFailed ? 'Did not load, try again' : 'Load more')}
              {total !== null && (
                <span className="font-mono text-2xs text-muted-foreground tabular-nums">
                  {formatInteger(events.length)} of {formatInteger(total)}
                </span>
              )}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
