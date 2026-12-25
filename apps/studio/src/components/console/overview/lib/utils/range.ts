import type { OverviewRange, WhiskersInstance, WhiskersProject } from '@/integrations/whiskers'
import { lastSignalAt } from '../../../shared/ring-state'
import type { OverviewSearch, OverviewSearchInput } from '../types'
import { DEFAULT_RANGE, RANGE_OPTIONS } from '../values'

export function parseOverviewSearch(search: OverviewSearchInput): OverviewSearch {
  const asked = RANGE_OPTIONS.find((option) => option.value === search.range)?.value
  return { range: asked === DEFAULT_RANGE ? undefined : asked }
}

export function rangeTitle(range: OverviewRange): string {
  return RANGE_OPTIONS.find((option) => option.value === range)?.long ?? range
}

/**
 * No review has finished and no app was heard from: the dashboard would be all zeros, so setup leads
 * instead. An older worker counts reviews of any outcome.
 */
export function isFreshInstance(
  worker: WhiskersInstance | undefined,
  projects: WhiskersProject[] | undefined,
): boolean {
  if (!worker || !projects) return false
  const reviews =
    worker.activity.completedReviews ??
    worker.stores.find((store) => store.table === 'review')?.rows ??
    0
  return reviews === 0 && !projects.some((project) => lastSignalAt(project))
}
