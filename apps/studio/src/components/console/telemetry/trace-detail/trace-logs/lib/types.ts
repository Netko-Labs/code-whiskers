import type { WhiskersLog } from '@/integrations/whiskers'
import type { SpanNode, Trace, TracePartProps } from '../../lib'

export type TraceLogsProps = TracePartProps & {
  traceId: string
  /** How many lines carry the trace id, counted by the worker; undefined until it said so. */
  total: number | undefined
}

export type LinesChoiceProps = {
  isOnlySpan: boolean
  onChange: (isOnlySpan: boolean) => void
  /** How many lines each of them has; undefined until that was read. */
  ofTrace: string | undefined
  ofSpan: string | undefined
}

export type TraceLines = {
  /** The ones chosen, oldest first, the way the request went. */
  lines: WhiskersLog[] | undefined
  /** Said when there are more than are listed. */
  note: string | undefined
  /** No line carries this trace's id. */
  isSilent: boolean
  isError: boolean
  retry: () => void
  choice: LinesChoiceProps
  /** The trace's lines as a search of the logs page. */
  search: { traceId: string; from: number; to: number }
}

export type TraceLogRowProps = {
  line: WhiskersLog
  trace: Trace
  /** The span that wrote it, when it is one of this trace. */
  node: SpanNode | undefined
  isSelected: boolean
  onSelect: (spanId: string) => void
}
