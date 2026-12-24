import { AttributeList } from '../../shared/attribute-list'
import { formatDuration } from '../../shared/telemetry-time'
import type { SpanEventsProps } from './lib'

/** What the span noted along the way, counted from its own start. */
export function SpanEvents({ events, startedAt }: SpanEventsProps) {
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {events.map((event, index) => (
        <li key={index} className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 items-baseline gap-3">
            <span className="shrink-0 font-mono text-muted-foreground text-xs tabular-nums">
              +{formatDuration(event.timestamp.getTime() - startedAt.getTime())}
            </span>
            <span className="min-w-0 break-words text-foreground text-ui">{event.name}</span>
          </span>
          <AttributeList attributes={event.attributes} />
        </li>
      ))}
    </ol>
  )
}
