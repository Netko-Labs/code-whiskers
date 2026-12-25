import type { LeavingRow, TriageEntry, TriageRowEntry } from '../types'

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
