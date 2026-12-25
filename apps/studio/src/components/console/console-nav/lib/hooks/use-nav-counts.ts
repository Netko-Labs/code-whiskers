import { useMemo } from 'react'
import { useConsoleItems, useTriageRecords, useViewer } from '../../../shared/console-data'
import type { ConsoleNavItem, TriageBucket } from '../../../shared/console-model'
import { useConsoleScope } from '../../../shared/console-scope'
import { navCountsOf } from '../nav-counts'
import { navPath } from '../utils'

/** Counts only where a source answers; every other row stays blank rather than show a zero that means nothing. */
export function useNavCounts(): Record<string, string> {
  const scope = useConsoleScope()
  const { items, now, sources, beyond } = useConsoleItems(scope)
  const records = useTriageRecords()
  const viewerId = useViewer()?.id

  return useMemo(
    () => navCountsOf({ items, now, sources, beyond, records, viewerId, scope }),
    [items, now, sources, beyond, records, viewerId, scope],
  )
}

export function countFor(counts: Record<string, string>, item: ConsoleNavItem): string {
  return counts[navPath(item)] ?? ''
}

/** What the sidebar says beside this bucket, for whoever names it elsewhere. */
export function useBucketCount(bucket: TriageBucket): string {
  return useNavCounts()[`/console/triage/${bucket}`] ?? ''
}
