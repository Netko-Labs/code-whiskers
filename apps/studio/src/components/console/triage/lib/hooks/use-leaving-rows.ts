import { useEffect, useMemo, useState } from 'react'
import { LEAVE_MS } from '../constants'
import type { LeavingRow, TriageEntry, TriageRowEntry } from '../types'
import { goneRows, mergeLeaving } from '../utils'

/**
 * Keeps a row that just left the list on screen for one fold, so triage reads as the item going
 * away rather than the list jumping. Derived during render so the row never blinks out first. A
 * new `viewKey` (bucket, tab, words) is a different list: nothing folds.
 */
export function useLeavingRows(entries: TriageEntry[], viewKey: string): TriageRowEntry[] {
  const signature = `${viewKey}|${entries.map(({ item }) => item.id).join(',')}`
  const [seen, setSeen] = useState({ signature, viewKey, entries, leaving: [] as LeavingRow[] })

  if (seen.signature !== signature) {
    const gone = seen.viewKey === viewKey ? goneRows(seen.entries, entries) : []
    const goneIds = new Set(gone.map(({ entry }) => entry.item.id))
    const kept = seen.viewKey === viewKey ? seen.leaving : []
    setSeen({
      signature,
      viewKey,
      entries,
      leaving: [...kept.filter(({ entry }) => !goneIds.has(entry.item.id)), ...gone],
    })
  }

  const { leaving } = seen
  useEffect(() => {
    if (leaving.length === 0) return
    const ids = new Set(leaving.map(({ entry }) => entry.item.id))
    const timer = setTimeout(() => {
      setSeen((current) => ({
        ...current,
        leaving: current.leaving.filter(({ entry }) => !ids.has(entry.item.id)),
      }))
    }, LEAVE_MS)
    return () => clearTimeout(timer)
  }, [leaving])

  return useMemo(() => mergeLeaving(entries, leaving), [entries, leaving])
}
