import type { RefObject } from 'react'
import type { WhiskersSpan, WhiskersTraceContext } from '@/integrations/whiskers'

export type TraceDetailSearch = {
  span?: string
}

export type TraceDetailPageProps = {
  traceId: string
  spanId: string | undefined
}

/** Milliseconds into the trace. */
export type Interval = {
  from: number
  to: number
}

export type SpanNode = {
  span: WhiskersSpan
  parent: SpanNode | undefined
  children: SpanNode[]
  time: Interval
  /** When none of the spans under it was running, so the time can only be its own. */
  own: Interval[]
  ownMs: number
  /** It failed, or anything under it did. */
  hasFailure: boolean
}

export type Trace = {
  root: SpanNode
  roots: SpanNode[]
  /** By span id. */
  nodes: ReadonlyMap<string, SpanNode>
  startedAt: Date
  durationMs: number
  services: string[]
  /** In the order they began. */
  failed: SpanNode[]
  /** The root names a parent that never arrived: the request began in something not seen here. */
  isCutOff: boolean
  /** Only its beginning: the worker reads a trace up to a number of spans. */
  isPartial: boolean
  /** Spans past that beginning, sent along because they failed. */
  lateFailures: number
}

export type TraceDetail = {
  trace: Trace | undefined
  context: WhiskersTraceContext | undefined
  isPending: boolean
  isError: boolean
  isContextError: boolean
  retry: () => void
}

export type SpanSelection = {
  /** The span the details are of: the one in the URL, else the one that most likely explains the trace. */
  current: SpanNode
  /** Only what the reader picked: a phone opens nothing on its own. */
  picked: SpanNode | undefined
  select: (spanId: string | undefined) => void
  /** Beside the waterfall when there is room; hidden, the details open under their row instead. */
  asideRef: RefObject<HTMLElement | null>
}

export type TracePartProps = {
  trace: Trace
  selection: SpanSelection
}

export type TraceHeaderProps = {
  traceId: string
  trace: Trace
  /** Spans the worker has of it. */
  stored: number | undefined
}

export type TraceErrorsProps = {
  context: WhiskersTraceContext | undefined
  isError: boolean
  onRetry: () => void
}

export type TraceViewProps = TraceDetailPageProps & {
  trace: Trace
  detail: TraceDetail
}
