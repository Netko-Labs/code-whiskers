import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { whiskersLogsQuery } from '@/integrations/whiskers'
import { RELATED_SLACK_MS } from '../../../lib'
import type { TraceLines, TraceLogsProps } from '../types'
import { linesCount, linesNote, spanLinesOf } from '../utils'

/** The lines that carry the trace's id, searched only around the time it ran. */
export function useTraceLines({ traceId, trace, selection, total }: TraceLogsProps): TraceLines {
  const [isOnlySpan, setIsOnlySpan] = useState(false)
  const { spanId } = selection.current.span
  const from = trace.startedAt.getTime() - RELATED_SLACK_MS
  const to = Math.ceil(trace.startedAt.getTime() + trace.durationMs) + RELATED_SLACK_MS
  const read = { projectIds: undefined, traceId }

  const all = useQuery({ ...whiskersLogsQuery(read, { from, to }), retry: false })
  const found = all.data && spanLinesOf(all.data, spanId, total)
  const own = useQuery({
    ...whiskersLogsQuery({ ...read, spanId }, { from, to }),
    enabled: isOnlySpan && !!all.data && !found,
    // Kept rows would be another span's.
    placeholderData: undefined,
    retry: false,
  })
  const ofSpan = found ?? own.data
  const newest = isOnlySpan ? ofSpan : all.data
  const totalShown = isOnlySpan ? undefined : total
  const retry = useRetryFailed()

  return {
    lines: newest && [...newest].reverse(),
    note: newest && linesNote(newest.length, totalShown),
    isSilent: all.data?.length === 0,
    isError: !newest && (all.isError || own.isError),
    retry,
    choice: {
      isOnlySpan,
      onChange: setIsOnlySpan,
      ofTrace: all.data && linesCount(all.data.length, total),
      ofSpan: ofSpan && linesCount(ofSpan.length, undefined),
    },
    search: { traceId, from, to },
  }
}
