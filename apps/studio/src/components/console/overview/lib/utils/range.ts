import type { OverviewRange, WhiskersInstance } from '@/integrations/whiskers'
import type { OverviewSearch, OverviewSearchInput } from '../types'
import { DEFAULT_RANGE, RANGE_OPTIONS } from '../values'

export function parseOverviewSearch(search: OverviewSearchInput): OverviewSearch {
  return {
    range: RANGE_OPTIONS.find((option) => option.value === search.range)?.value ?? DEFAULT_RANGE,
  }
}

export function rangeTitle(range: OverviewRange): string {
  return RANGE_OPTIONS.find((option) => option.value === range)?.long ?? range
}

/** No review and no error event yet: the dashboard would be all zeros, so setup leads instead. */
export function isFreshInstance(worker: WhiskersInstance | undefined): boolean {
  if (!worker) return false
  const rows = (table: string) => worker.stores.find((store) => store.table === table)?.rows ?? 0
  return rows('review') === 0 && rows('event') === 0
}
