import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState, LoadNote } from '@/components/shared/empty-state'
import type { IssueEventProps } from '../lib'
import { EventBar } from './event-bar'
import { EventEvidence } from './event-evidence'
import { EventSkeleton } from './event-skeleton'

/** One event of the issue, the newest first; everything under the bar belongs to it. */
export function IssueEvent({ issue, state }: IssueEventProps) {
  const { event, status, isLatestAsked } = state

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <EventBar issue={issue} state={state} />
      {event && <EventEvidence event={event} isStale={state.isStepping} />}
      {status === 'pending' && <EventSkeleton />}
      {status === 'failed' && <LoadNote onRetry={state.retry}>The event did not load.</LoadNote>}
      {status === 'missing' && (
        <EmptyState
          size="inline"
          expression="sleeping"
          title={isLatestAsked ? 'No event is stored any more' : 'This event is gone'}
          description={
            isLatestAsked
              ? 'They expired. The issue and its counts stay, and the next event shows here.'
              : 'It expired, or the link to it is incomplete.'
          }
          action={
            !isLatestAsked && (
              <Button size="sm" onClick={() => state.goTo(null)}>
                Show the latest
              </Button>
            )
          }
        />
      )}
    </div>
  )
}
