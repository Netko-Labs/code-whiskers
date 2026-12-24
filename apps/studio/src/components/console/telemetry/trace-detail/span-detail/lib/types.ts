import type { WhiskersSpan } from '@/integrations/whiskers'
import type { SpanNode, Trace } from '../../lib'

export type SpanDetailProps = {
  node: SpanNode
  trace: Trace
}

/** Why a span says it failed. */
export type SpanFailure = {
  /** The exception's class; absent for a plain status message. */
  type?: string
  message?: string
  /** Where it came from, without the message it begins with. */
  frames?: string[]
}

export type SpanFailuresProps = {
  failures: SpanFailure[]
  /** Only what went wrong, in a few lines. */
  isBrief?: boolean
}

export type SpanEventsProps = {
  events: WhiskersSpan['events']
  startedAt: Date
}
