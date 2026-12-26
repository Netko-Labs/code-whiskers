import { useQuery } from '@tanstack/react-query'
import { useRealtimeFallback } from '@/integrations/realtime'
import { whiskersLogVolumeQuery } from '@/integrations/whiskers'
import { useScopeReach } from '../../../../shared/console-scope'
import { refreshEvery } from '../../../../shared/failed-reads'
import { bandsOf } from '../../../shared/telemetry-levels'
import { isUncounted } from '../../../shared/time-chart'
import type { LogsExplorerState } from '../types'
import { matchingLines } from '../utils'
import { COUNT_FALLBACK_MS, VOLUME_BUCKETS } from '../values'

/**
 * Lines per column and level. Counted without the level filter, so the levels that are switched off
 * keep their numbers; only a filter finer than the chart's own levels has to be counted for itself.
 */
export function useLogVolume({ filter, window, isLive }: LogsExplorerState) {
  const fallbackMs = useRealtimeFallback(COUNT_FALLBACK_MS)
  const { reach, retry } = useScopeReach()
  const levels = filter.levels ?? []
  const { data, isError, isPlaceholderData } = useQuery({
    ...whiskersLogVolumeQuery(
      { ...filter, levels: bandsOf(levels).isWhole ? undefined : levels },
      window,
      VOLUME_BUCKETS,
    ),
    retry: false,
    refetchInterval: refreshEvery(isLive && fallbackMs),
  })

  const isNone = !!data && matchingLines(data.buckets) === 0
  const isUnread = isUncounted({ isNone, isPlaceholderData, reach })
  return {
    data: isUnread ? undefined : data,
    isError,
    isPlaceholderData: isPlaceholderData && !isUnread,
    retry,
  }
}
