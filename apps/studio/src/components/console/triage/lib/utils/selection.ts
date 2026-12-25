import type { OpenPlace, SelectionAnchor, SelectionRequest, TriageEntry } from '../types'

/**
 * What the address asks for, while it is here. Whatever is open stays open when others arrive above
 * it, and when its row leaves by itself: nobody is taken away from what they read, or presses a key
 * for one thing and decides about another. Once it is dealt with, the one that took its place opens.
 * A list seen for the first time opens its first row, once every part of it is here.
 */
export function nextSelection(
  { entries, view, requestedId, isSettled, follow }: SelectionRequest,
  anchor: SelectionAnchor | null,
): TriageEntry | undefined {
  const entryOf = (id: string | undefined) => entries.find(({ item }) => item.id === id)
  const requested = entryOf(requestedId)
  if (requested) return requested
  if (anchor?.view === view && anchor.requestedId === requestedId) {
    const open = entryOf(anchor.entry.item.id)
    if (open) return open
    const left = follow(anchor.entry)
    // One that opened by itself was asked for by nobody: an empty list may say that it is empty.
    const isKept = !left.isDealtWith && (requestedId !== undefined || entries.length > 0)
    return isKept ? left.entry : entries[Math.min(anchor.index, entries.length - 1)]
  }
  return requestedId === undefined && isSettled ? entries[0] : undefined
}

/** Null for one without a row, whose anchor stays what it was. */
export function anchorOf(
  { entries, view, requestedId }: SelectionRequest,
  selected: TriageEntry | undefined,
): SelectionAnchor | null {
  const index = selected ? entries.indexOf(selected) : -1
  return selected && index !== -1 ? { view, requestedId, entry: selected, index } : null
}

export const isSameAnchor = (a: SelectionAnchor, b: SelectionAnchor | null): boolean =>
  a.view === b?.view &&
  a.requestedId === b.requestedId &&
  a.entry === b.entry &&
  a.index === b.index

/** The row that many places on; both ends hold. After one whose row is gone comes what took its place. */
export function stepFrom(
  entries: TriageEntry[],
  { id, place }: OpenPlace,
  step: number,
): string | undefined {
  const index = entries.findIndex(({ item }) => item.id === id)
  const from = index === -1 ? place - (step > 0 ? 1 : 0) : index
  return entries[Math.min(entries.length - 1, Math.max(0, from + step))]?.item.id
}
