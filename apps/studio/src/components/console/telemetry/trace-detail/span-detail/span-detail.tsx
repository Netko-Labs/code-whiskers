import { KeyValue, KeyValueList, Section } from '@/components/shared/page'
import { AttributeList } from '../../shared/attribute-list'
import { formatClock, formatDuration } from '../../shared/telemetry-time'
import { formatShare } from '../../shared/telemetry-words'
import { failuresOf, KIND_WORDS, plainAttributes, plainEvents, type SpanDetailProps } from './lib'
import { SpanEvents } from './span-events'
import { SpanFailures } from './span-failures'

/** One span in full: why it failed, where its time went, what it carried. */
export function SpanDetail({ node, trace }: SpanDetailProps) {
  const { span, time, ownMs, children } = node
  const attributes = plainAttributes(span)
  const events = plainEvents(span)
  const kind = KIND_WORDS[span.kind]

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="m-0 break-words font-semibold text-foreground text-ui">{span.name}</h2>
        <p className="m-0 text-2xs text-muted-foreground">
          {span.service}
          {kind && `, ${kind}`}
        </p>
      </div>
      <SpanFailures failures={failuresOf(span)} />
      <KeyValueList>
        <KeyValue label="Took" isMono>
          {formatDuration(span.durationMs)}
          <span className="font-sans text-2xs text-muted-foreground">
            {' '}
            {formatShare(span.durationMs, trace.durationMs)} of the trace
          </span>
        </KeyValue>
        {children.length > 0 && (
          <KeyValue label="Its own time" isMono>
            {formatDuration(ownMs)}
          </KeyValue>
        )}
        <KeyValue label="Began" isMono>
          +{formatDuration(time.from)}
          <span className="text-muted-foreground"> {formatClock(span.startTime)}</span>
        </KeyValue>
        {span.version && (
          <KeyValue label="Version" isMono>
            {span.version}
          </KeyValue>
        )}
        {span.environment && (
          <KeyValue label="Environment" isMono>
            {span.environment}
          </KeyValue>
        )}
        <KeyValue label="Span id" isMono>
          {span.spanId}
        </KeyValue>
      </KeyValueList>
      {events.length > 0 && (
        <Section title="Events">
          <SpanEvents events={events} startedAt={span.startTime} />
        </Section>
      )}
      {Object.keys(attributes).length > 0 && (
        <Section title="Attributes">
          <AttributeList attributes={attributes} />
        </Section>
      )}
    </div>
  )
}
