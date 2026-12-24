import { cn } from '@code-whiskers/ui/lib/utils'
import { PAGE_COLUMNS, RAIL_STICKY } from '@/components/shared/page'
import { type TraceViewProps, useSpanSelection } from './lib'
import { failuresOf, SpanDetail, SpanFailures } from './span-detail'
import { TraceErrors } from './trace-errors'
import { TraceHeader } from './trace-header'
import { TraceLogs } from './trace-logs'
import { Waterfall } from './waterfall'

/** The waterfall with its logs and errors under it, and the selected span beside all of them. */
export function TraceView({ traceId, spanId, trace, detail }: TraceViewProps) {
  const selection = useSpanSelection(trace, spanId)
  const { current, picked, asideRef } = selection
  const [failure] = failuresOf(current.span)

  return (
    <>
      <TraceHeader traceId={traceId} trace={trace} stored={detail.context?.spans} />
      <div className={cn(PAGE_COLUMNS, 'animate-enter-up')}>
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex min-w-0 flex-col gap-4">
            {failure && !picked && (
              <div className="flex flex-col gap-1.5 @5xl/trace:hidden">
                <p className="m-0 line-clamp-2 break-words text-2xs text-muted-foreground">
                  {current.span.name}, {current.span.service}
                </p>
                <SpanFailures failures={[failure]} isBrief />
              </div>
            )}
            <Waterfall trace={trace} selection={selection} />
          </div>
          <TraceErrors
            context={detail.context}
            isError={detail.isContextError}
            onRetry={detail.retry}
          />
          <TraceLogs
            traceId={traceId}
            trace={trace}
            selection={selection}
            total={detail.context?.logs}
          />
        </div>
        <aside
          ref={asideRef}
          aria-label="Selected span"
          className={cn(
            RAIL_STICKY,
            'hidden min-w-0 @5xl/trace:block @5xl/trace:max-h-[calc(100dvh-var(--spacing-topbar)-3rem)] @5xl/trace:overflow-y-auto',
          )}
        >
          <SpanDetail key={current.span.spanId} node={current} trace={trace} />
        </aside>
      </div>
    </>
  )
}
