import type { WhiskersTrace, WhiskersTraceStats, WindowSpec } from '@/integrations/whiskers'
import type { RangeSearch } from '../../shared/telemetry-time'

export type TraceSearch = RangeSearch & {
  q?: string
  service?: string
  environment?: string
  errors?: boolean
  minMs?: number
  sort?: 'slowest'
}

export type TracesPageProps = {
  search: TraceSearch
}

/** `replace` for what is typed letter by letter, so Back does not spell it backwards. */
export type TraceUpdate = (patch: Partial<TraceSearch>, options?: { replace?: boolean }) => void

export type TraceListState = {
  traces: WhiskersTrace[]
  isPending: boolean
  isError: boolean
  /** Still the traces of the previous filter. */
  isStale: boolean
  hasMore: boolean
  isLoadingMore: boolean
  isMoreError: boolean
  loadMore: () => void
}

export type TraceStatsState = {
  /** Over every trace the filter matches in the window, however few of them are listed. */
  data: WhiskersTraceStats | undefined
  isError: boolean
  isStale: boolean
}

export type TracesState = {
  search: TraceSearch
  window: WindowSpec
  isFiltered: boolean
  update: TraceUpdate
  clearFilters: () => void
  retry: () => void
  list: TraceListState
  stats: TraceStatsState
}

export type TracesPartProps = {
  state: TracesState
}

/** The length every bar on the page is measured against. */
export type DurationScale = {
  fullMs: number
  p95Ms: number | null
}

export type DurationMark = {
  percent: number
  /** Longer than the scale: the number says how long, the bar only that it goes on. */
  isCut: boolean
}

export type TracesHeaderProps = {
  /** Unknown while the traces are on their way. */
  scale?: DurationScale
}

export type TraceRowProps = {
  trace: WhiskersTrace
  scale: DurationScale
}

export type DurationBarProps = {
  durationMs: number
  isFailed: boolean
  scale: DurationScale
  className?: string
}
