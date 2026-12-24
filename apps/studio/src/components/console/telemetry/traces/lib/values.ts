import type { MenuOption } from '@/components/shared/toolbar'
import type { RangeKey } from '../../shared/telemetry-time'
import type { TraceSearch } from './types'

export const TRACE_RANGE_FALLBACK: RangeKey = '24h'
export const TRACE_BUCKETS = 48

export const MIN_DURATIONS_MS = [100, 500, 1_000, 5_000]

export const SORT_OPTIONS: MenuOption<'recent' | 'slowest'>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'slowest', label: 'Slowest first' },
]

export const NO_TRACE_FILTERS: Partial<TraceSearch> = {
  q: undefined,
  service: undefined,
  environment: undefined,
  errors: undefined,
  minMs: undefined,
}

/** What ran and where, how much of it failed, how long it took, when. Names need more room than bars. */
export const TRACE_GRID =
  'grid grid-cols-[minmax(0,1fr)_72px_minmax(120px,0.9fr)_60px_96px] items-center gap-x-4 px-gutter @max-4xl/list:grid-cols-[minmax(0,1fr)_52px_minmax(96px,0.4fr)_60px_96px]'
