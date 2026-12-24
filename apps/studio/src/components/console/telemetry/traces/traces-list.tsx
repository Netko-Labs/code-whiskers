import { Button } from '@code-whiskers/ui/components/button'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { QuietWindow } from '../shared/quiet-window'
import { durationScale, TRACE_RANGE_FALLBACK, type TracesPartProps, tracesNote } from './lib'
import { TraceRow } from './trace-row'
import { TracesHeader } from './traces-header'
import { TracesSkeleton } from './traces-skeleton'

export function TracesList({ state }: TracesPartProps) {
  const { search, list, stats } = state

  if (list.isPending || (list.isStale && list.traces.length === 0)) return <TracesSkeleton />
  if (list.isError) return <ErrorState onRetry={state.retry} />
  if (list.traces.length === 0) {
    return (
      <QuietWindow
        signal="traces"
        search={search}
        fallback={TRACE_RANGE_FALLBACK}
        isFiltered={state.isFiltered}
        onClear={state.clearFilters}
        onRange={state.update}
      />
    )
  }

  const scale = durationScale(stats.data, list.traces)
  return (
    <section
      aria-label="Traces"
      className={cn(
        '@container/list flex min-w-0 flex-col transition-opacity duration-base',
        list.isStale && 'opacity-50',
      )}
    >
      <TracesHeader scale={scale} />
      <DataList label="Traces" isAnimated={false}>
        {list.traces.map((trace) => (
          <TraceRow key={trace.traceId} trace={trace} scale={scale} />
        ))}
      </DataList>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-gutter py-2.5 text-2xs text-muted-foreground">
        <span className="tabular-nums">
          {tracesNote(list.traces.length, stats.data?.count, search.sort)}
        </span>
        {list.hasMore && (
          <span className="flex items-center gap-2">
            {list.isMoreError && 'More traces did not load.'}
            <Button
              size="sm"
              variant="outline"
              onClick={list.loadMore}
              disabled={list.isLoadingMore}
            >
              {list.isLoadingMore && <Spinner className="size-3.5" />}
              {list.isMoreError ? 'Try again' : 'Load more'}
            </Button>
          </span>
        )}
      </div>
    </section>
  )
}
