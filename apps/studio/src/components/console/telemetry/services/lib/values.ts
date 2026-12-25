import type { MenuOption } from '@/components/shared/toolbar'
import { HOUR_MS } from '@/shared/format-date'
import type { RangeKey } from '../../shared/telemetry-time'
import type { ServiceSort } from './types'

export const SERVICES_RANGE_FALLBACK: RangeKey = '24h'
export const SERVICE_BUCKETS = 24
/** A service with an environment per branch would push the others off the page. */
export const RUNS_SHOWN = 4
/** An environment that says nothing for this long, while another one does, is hardly in use. */
export const RUN_QUIET_MS = HOUR_MS

export const SERVICE_SORTS: MenuOption<ServiceSort>[] = [
  { value: 'failing', label: 'Most failures' },
  { value: 'busiest', label: 'Busiest' },
  { value: 'slowest', label: 'Slowest' },
  { value: 'name', label: 'Name' },
]

/**
 * Who; how much and how much of it failed; how slow; what it logged; when it was last heard. Under
 * 896px the three measures stand under the name, side by side until there is no room for that either.
 */
export const SERVICE_GRID =
  'grid grid-cols-[minmax(180px,1.1fr)_repeat(3,minmax(0,1fr))_56px] items-start gap-x-6 px-gutter @max-4xl/list:grid-cols-3 @max-4xl/list:gap-y-2 @max-2xl/list:grid-cols-[minmax(0,1fr)_auto] pointer-coarse:@max-2xl/list:gap-y-0'
export const NAME_CELL = 'min-w-0 @max-4xl/list:col-span-2 @max-2xl/list:col-span-1'
/** Folded, the three stand one under the other, and a finger needs room for the numbers of each. */
export const METRIC_CELL =
  'min-w-0 @max-2xl/list:col-span-2 @max-2xl/list:empty:hidden pointer-coarse:@max-2xl/list:flex pointer-coarse:@max-2xl/list:min-h-control pointer-coarse:@max-2xl/list:items-center'
