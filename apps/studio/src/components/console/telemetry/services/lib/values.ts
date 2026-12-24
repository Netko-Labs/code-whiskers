import type { MenuOption } from '@/components/shared/toolbar'
import type { RangeKey } from '../../shared/telemetry-time'
import type { ServiceSort } from './types'

export const SERVICES_RANGE_FALLBACK: RangeKey = '24h'
export const SERVICE_BUCKETS = 24
/** A service with an environment per branch would push the others off the page. */
export const RUNS_SHOWN = 4

export const SERVICE_SORTS: MenuOption<ServiceSort>[] = [
  { value: 'failing', label: 'Most failures' },
  { value: 'busiest', label: 'Busiest' },
  { value: 'slowest', label: 'Slowest' },
  { value: 'name', label: 'Name' },
]

/** Who; how much and how much of it failed; how slow; what it logged; when it was last heard. */
export const SERVICE_GRID =
  'grid grid-cols-[minmax(180px,1.1fr)_repeat(3,minmax(0,1fr))_56px] items-start gap-x-6 px-gutter @max-4xl/list:grid-cols-[minmax(0,1fr)_auto] @max-4xl/list:gap-y-2'
export const METRIC_CELL = 'min-w-0 @max-4xl/list:col-span-2'
