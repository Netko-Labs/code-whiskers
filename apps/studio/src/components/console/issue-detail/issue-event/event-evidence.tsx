import { type EventEvidenceProps, errorsOf } from '../lib'
import { EventBreadcrumbs } from './event-breadcrumbs'
import { EventContext } from './event-context'
import { EventLogs } from './event-logs'
import { EventRequest } from './event-request'
import { EventStack } from './event-stack'

/** In the order somebody debugs: what threw, what led to it, what else was going on, with what. */
export function EventEvidence({ event, isStale }: EventEvidenceProps) {
  return (
    <div
      data-stale={isStale || undefined}
      className="flex flex-col gap-8 transition-opacity duration-fast data-stale:opacity-50"
    >
      <EventStack errors={errorsOf(event)} message={event.message} />
      {event.breadcrumbs.length > 0 && <EventBreadcrumbs event={event} />}
      {event.logs.length > 0 && <EventLogs event={event} />}
      {event.request && <EventRequest request={event.request} />}
      <EventContext event={event} />
    </div>
  )
}
