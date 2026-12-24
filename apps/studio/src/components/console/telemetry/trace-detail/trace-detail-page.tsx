import { cn } from '@code-whiskers/ui/lib/utils'
import { ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useTabName } from '../../console-topbar'
import { VERBATIM } from '../shared/telemetry-words'
import { type TraceDetailPageProps, useTraceDetail } from './lib'
import { TraceMissing } from './trace-missing'
import { TraceSkeleton } from './trace-skeleton'
import { TraceView } from './trace-view'

/** The page to see what one request did, in what order, and which part of it was slow or failed. */
export function TraceDetailPage({ traceId, spanId }: TraceDetailPageProps) {
  const detail = useTraceDetail(traceId)
  const { trace } = detail
  useTabName(trace?.root.span.name)

  if (detail.isError) {
    return <ErrorState isPageTitle title="The trace did not load" onRetry={detail.retry} />
  }
  if (!trace && !detail.isPending) return <TraceMissing />
  return (
    <Page className={cn('@container/trace', VERBATIM)}>
      {trace ? (
        <TraceView traceId={traceId} spanId={spanId} trace={trace} detail={detail} />
      ) : (
        <>
          <h1 className="sr-only">Trace {traceId}</h1>
          <TraceSkeleton />
        </>
      )}
    </Page>
  )
}
