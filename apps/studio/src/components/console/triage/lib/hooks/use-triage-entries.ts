import { useMemo } from 'react'
import { isBeingWritten } from '@/integrations/own-writes'
import {
  statusFor,
  useConsoleItems,
  useDoneItems,
  useTriageRecords,
  useViewer,
} from '../../../shared/console-data'
import type { TriageBucket } from '../../../shared/console-model'
import { useConsoleScope, useForeignOwner } from '../../../shared/console-scope'
import type { TriageEntries } from '../types'
import { bucketEntries, doneEntries, entriesOf, followEntry } from '../utils'

/** Everything in the bucket, or everything of it that was decided in the last week. */
export function useTriageEntries(bucket: TriageBucket, isDone: boolean): TriageEntries {
  const scope = useConsoleScope()
  const canCountAlerts = useForeignOwner(scope) === null
  const { items, now, sources, beyond } = useConsoleItems(scope)
  const done = useDoneItems(scope, isDone, now)
  const records = useTriageRecords()
  const viewerId = useViewer()?.id

  return useMemo(() => {
    const request = { bucket, viewerId }
    const all = entriesOf(isDone ? done.items : items, records, scope, now)
    const byId = new Map(all.map((entry) => [entry.item.id, entry]))
    return {
      scope,
      canCountAlerts,
      entries: isDone ? doneEntries(all, request) : bucketEntries(all, request),
      follow: (entry, isBack) => {
        const { item } = entry
        const latest = byId.get(item.id) ?? { item, status: statusFor(item, records, now) }
        return followEntry(entry, latest, { ...request, isBack, isBeingWritten })
      },
      beyond,
      sources: isDone ? done.sources : sources,
      goneCount: isDone ? done.goneCount : 0,
      // A rule says nothing about whether anything ever arrived for it to watch.
      hasHistory: items.some(({ alert }) => !alert) || records.size > 0,
    }
  }, [canCountAlerts, bucket, isDone, scope, items, now, sources, beyond, done, records, viewerId])
}
