import { DAY_MS } from '@/shared/format-date'
import type { LeavingRow, RecencyGroup, TriageEntry, TriageGroup, TriageRowEntry } from '../types'
import { RECENCY_LABELS, RECENCY_ORDER } from '../values'

export function recencyOf(at: Date | null | undefined, now: Date): RecencyGroup {
  if (!at) return 'earlier'
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (at.getTime() >= startOfToday) return 'today'
  return at.getTime() >= startOfToday - 6 * DAY_MS ? 'week' : 'earlier'
}

/** Bands by when `timeOf` says it was; the order inside a band is the list's own. */
export function groupByRecency(
  rows: TriageRowEntry[],
  timeOf: (entry: TriageEntry) => Date | null | undefined,
  now = new Date(),
): TriageGroup[] {
  const groups = new Map<RecencyGroup, TriageRowEntry[]>()
  for (const row of rows) {
    const key = recencyOf(timeOf(row), now)
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return RECENCY_ORDER.flatMap((key) => {
    const grouped = groups.get(key)
    return grouped ? [{ key, label: RECENCY_LABELS[key], rows: grouped }] : []
  })
}

const idOf = ({ item }: TriageEntry) => item.id

export function goneRows(before: TriageEntry[], after: TriageEntry[]): LeavingRow[] {
  const present = new Set(after.map(idOf))
  return before.flatMap((entry, index) => (present.has(idOf(entry)) ? [] : [{ entry, index }]))
}

/** Rows that just left go back where they were, flagged, so they can fold away in place. */
export function mergeLeaving(entries: TriageEntry[], leaving: LeavingRow[]): TriageRowEntry[] {
  const rows: TriageRowEntry[] = entries.map((entry) => ({ ...entry, isLeaving: false }))
  const present = new Set(entries.map(idOf))
  const gone = leaving.filter(({ entry }) => !present.has(idOf(entry)))
  for (const { entry, index } of gone.sort((a, b) => a.index - b.index)) {
    rows.splice(Math.min(index, rows.length), 0, { ...entry, isLeaving: true })
  }
  return rows
}
