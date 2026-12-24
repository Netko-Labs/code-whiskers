import { useMemo, useRef } from 'react'
import {
  countSources,
  inBucket,
  isCutShort,
  isInOrganization,
  statusFor,
  unansweredOf,
  useConsoleItems,
  useTriageRecords,
  useViewer,
} from '../../../shared/console-data'
import type { TriageBucket, TriageFilter } from '../../../shared/console-model'
import { isInScope, useConsoleScope } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import { useConsoleStore } from '../../../use-console-store'
import type { SelectionAnchor, TriageItemsResult } from '../types'
import { matchesFilter, nextSelection } from '../utils'
import { FILTER_SOURCES } from '../values'

export function useTriageItems(
  bucket: TriageBucket,
  filter: TriageFilter,
  selectedId: string | undefined,
): TriageItemsResult {
  const { items, sources } = useConsoleItems()
  const records = useTriageRecords()
  const viewer = useViewer()
  const orgLogin = useConsoleStore((s) => s.orgLogin)
  const scope = useConsoleScope()
  const anchor = useRef<SelectionAnchor | null>(null)
  const retry = useRetryFailed()

  return useMemo(() => {
    const now = new Date()
    const visible = items.filter(
      (item) =>
        inBucket(item, statusFor(item, records, now), bucket, viewer?.id) &&
        isInOrganization(item, orgLogin) &&
        isInScope(scope, item) &&
        matchesFilter(item, filter),
    )
    const index = visible.findIndex((item) => item.id === selectedId)
    if (selectedId && index >= 0) anchor.current = { id: selectedId, index }
    const selected = nextSelection(visible, selectedId, anchor.current)
    const reads = countSources({
      lists: FILTER_SOURCES[filter],
      isScoped: scope.value !== null,
      isMine: bucket === 'assigned',
    })
    return {
      items: visible,
      selected,
      gaps: unansweredOf(sources, reads),
      // What is assigned is asked for by id, and issues don't snooze: neither ends early.
      isCut: bucket === 'inbox' && isCutShort(sources, reads),
      retry,
    }
  }, [items, sources, records, viewer, orgLogin, scope, bucket, filter, selectedId, retry])
}
