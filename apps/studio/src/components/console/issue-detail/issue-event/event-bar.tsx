import { buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconGitCommit } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import { eventNameOf, type IssueEventProps, isOnlyEvent, lateInstantOf } from '../lib'
import { ReleaseLink } from '../shared/release-link'
import { EventPicker } from './event-picker'
import { EventSteps } from './event-steps'

const DOT = <span className="text-faint"> · </span>

/** Which event is on screen and the ways to another one; it stays in reach while they scroll. */
export function EventBar({ issue, state }: IssueEventProps) {
  const { event } = state
  const happenedAt = event && lateInstantOf(event)

  return (
    <div className="-mx-gutter sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-border border-b bg-background px-gutter py-2 @5xl:mx-0 @5xl:px-0">
      <div className="flex min-w-0 flex-1 basis-60 items-baseline gap-x-2.5">
        <h2 className="m-0 shrink-0 font-semibold text-foreground text-ui">
          {eventNameOf(event, issue.eventCount)}
        </h2>
        {event && (
          <div className="flex min-w-0 whitespace-pre text-2xs text-muted-foreground">
            <span className="ring-room tap-room min-w-0 truncate">
              <time
                dateTime={event.receivedAt.toISOString()}
                title={formatDateTime(event.receivedAt)}
              >
                {formatAgo(event.receivedAt)}
              </time>
              {happenedAt && (
                <>
                  {DOT}
                  <time dateTime={happenedAt.toISOString()} title={formatDateTime(happenedAt)}>
                    happened {formatAgo(happenedAt)}
                  </time>
                </>
              )}
              {event.environment && (
                <>
                  {DOT}
                  {event.environment}
                </>
              )}
              {event.release && (
                <>
                  {DOT}
                  <ReleaseLink
                    release={event.release}
                    projectId={issue.projectId}
                    className="hover:text-foreground"
                  />
                </>
              )}
            </span>
            {event.transaction && (
              <span
                title={event.transaction}
                className="hidden min-w-0 shrink-[999] overflow-hidden text-ellipsis @3xl:block"
              >
                {DOT}
                <span className="font-mono">{event.transaction}</span>
              </span>
            )}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {event?.hasSpans && event.traceId && (
          <Link
            to="/console/traces/$traceId"
            params={{ traceId: event.traceId }}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'xs' }),
              /* Known last: on a line of its own it would push the steps from under a thumb. */
              '@max-2xl:order-last',
            )}
          >
            <IconGitCommit stroke={1.75} />
            Open the trace
          </Link>
        )}
        {!isOnlyEvent(event, issue.eventCount) && (
          <>
            <EventSteps state={state} />
            <EventPicker issue={issue} currentId={event?.id ?? null} onPick={state.goTo} />
          </>
        )}
      </div>
    </div>
  )
}
