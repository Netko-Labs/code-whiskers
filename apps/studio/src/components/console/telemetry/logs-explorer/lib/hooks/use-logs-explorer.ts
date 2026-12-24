import { useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { useConsoleScope } from '../../../../shared/console-scope'
import { isPinned, windowSpecOf } from '../../../shared/telemetry-time'
import type { LogSearch, LogsExplorerState, LogUpdate } from '../types'
import { applyQuery, isLogSearchFiltered, nextLogSearch, tokenOf, toLogFilter } from '../utils'
import { LOG_RANGE_FALLBACK, NO_LOG_FILTERS } from '../values'

/**
 * The URL owns the search. The stream scrolls by itself: another list is read from its top, a paused
 * one from where the reader is.
 */
export function useLogsExplorer(search: LogSearch): LogsExplorerState {
  const navigate = useNavigate({ from: '/console/live-logs' })
  const { projectIds } = useConsoleScope()

  return useMemo(() => {
    const update: LogUpdate = (patch, options) =>
      void navigate({
        search: (previous) => nextLogSearch(previous, patch),
        replace: options?.replace,
        resetScroll: false,
      })
    return {
      search,
      filter: toLogFilter(search, projectIds),
      window: windowSpecOf(search, LOG_RANGE_FALLBACK),
      isLive: !isPinned(search),
      isFiltered: isLogSearchFiltered(search),
      update,
      narrow: (key, value) =>
        update(applyQuery(search, { tokens: [tokenOf(key, value)], text: search.q ?? '' })),
      clearFilters: () => update(NO_LOG_FILTERS),
    }
  }, [search, projectIds, navigate])
}
