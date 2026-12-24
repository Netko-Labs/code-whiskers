import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersTraceContextQuery, whiskersTraceQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { TraceDetail } from '../types'
import { buildTrace } from '../utils'

/** Spans first; what else the trace left behind fills in after, without holding them back. */
export function useTraceDetail(traceId: string): TraceDetail {
  const spans = useQuery({ ...whiskersTraceQuery(traceId), retry: false })
  const context = useQuery({ ...whiskersTraceContextQuery(traceId), retry: false })
  const trace = useMemo(() => buildTrace(spans.data ?? []), [spans.data])
  const retry = useRetryFailed()

  return {
    trace,
    context: context.data,
    isPending: spans.isPending,
    isError: spans.isError && !spans.data,
    isContextError: context.isError && !context.data,
    retry,
  }
}
