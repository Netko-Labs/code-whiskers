import { useQuery } from '@tanstack/react-query'
import { TELEMETRY_LEVELS, whiskersExplorerPatternsQuery } from '@/integrations/whiskers'
import { useMinute } from '@/shared/format-date'
import { useRetryFailed } from '../../../../../shared/failed-reads'
import type { LogsExplorerState } from '../../../lib'
import type { LogPatternsRead } from '../types'

/** Every kind of line in the window, whatever its level unless some were asked for. */
export function useLogPatterns({ filter, window }: LogsExplorerState): LogPatternsRead {
  const levels = filter.levels?.length ? filter.levels : [...TELEMETRY_LEVELS]
  const { data, isError, isPlaceholderData } = useQuery({
    ...whiskersExplorerPatternsQuery({ ...filter, levels }, window),
    retry: false,
  })
  const retry = useRetryFailed()
  useMinute()
  // None is only said of what is asked now.
  const isUnread = isPlaceholderData && data?.length === 0
  return { patterns: isUnread ? undefined : data, isError, isStale: isPlaceholderData, retry }
}
