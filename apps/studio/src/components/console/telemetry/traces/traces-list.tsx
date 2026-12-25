import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList, DataListFooter } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { QuietWindow } from '../shared/quiet-window'
import {
  durationScale,
  isTraceSearchFiltered,
  TRACE_RANGE_FALLBACK,
  type TracesPartProps,
  tracesNote,
} from './lib'
import { TraceRow } from './trace-row'
import { TracesHeader } from './traces-header'
import { TracesSkeleton } from './traces-skeleton'

export function TracesList({ state }: TracesPartProps) {
  const { search, list, stats } = state
  useMinute()

  if (list.isPending || (list.isStale && list.traces.length === 0)) return <TracesSkeleton />
  if (list.isError) return <ErrorState title="Traces did not load" onRetry={state.retry} />
  if (list.traces.length === 0) {
    return (
      <QuietWindow
        signal="traces"
        search={search}
        fallback={TRACE_RANGE_FALLBACK}
        query={search.q}
        isFiltered={isTraceSearchFiltered({ ...search, q: undefined })}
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
      <DataListFooter
        more={
          list.hasMore && {
            noun: 'traces',
            isLoading: list.isLoadingMore,
            isError: list.isMoreError,
            onMore: list.loadMore,
          }
        }
      >
        {tracesNote(list.traces.length, stats.data?.count, search.sort)}
      </DataListFooter>
    </section>
  )
}
