import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { repositoriesQuery } from '@/integrations/studio-api'
import { useConsoleItems, useTriageRecords, useViewer } from '../../../shared/console-data'
import type { ConsoleNavItem } from '../../../shared/console-model'
import { countText, navCountsOf } from '../nav-counts'
import { navPath } from '../utils'

/** Counts only where a source answers; every other row stays blank rather than show a zero that means nothing. */
export function useNavCounts(): Record<string, string> {
  const { items, sources, unresolvedTotal } = useConsoleItems()
  const records = useTriageRecords()
  const viewerId = useViewer()?.id
  const { data: repositories } = useQuery({ ...repositoriesQuery(), retry: false })

  return useMemo(
    () => ({
      ...navCountsOf({ items, sources, records, viewerId, unresolvedTotal }),
      '/console/repositories': countText(repositories?.length ?? 0),
    }),
    [items, sources, unresolvedTotal, records, viewerId, repositories],
  )
}

export function countFor(counts: Record<string, string>, item: ConsoleNavItem): string {
  return counts[navPath(item)] ?? ''
}
