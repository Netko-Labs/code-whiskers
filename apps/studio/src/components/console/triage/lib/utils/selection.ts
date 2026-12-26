import { fromPlace } from '@/components/shared/data-list'
import type {
  LeftSelection,
  OpenPlace,
  SelectionAnchor,
  SelectionRequest,
  TriageEntry,
  TriageKeysInput,
} from '../types'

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
    const left = follow(anchor.entry, anchor.isBack)
    // One that opened by itself was asked for by nobody: an empty list may say that it is empty.
    const isKept = !left.isDealtWith && (requestedId !== undefined || entries.length > 0)
    return isKept ? left.entry : entries[Math.min(anchor.index, entries.length - 1)]
  }
  return requestedId === undefined && isSettled ? entries[0] : undefined
}

/** Whether the address names what was open here. A teammate's link or yesterday's tab may not. */
export const wasOpenHere = (
  { requestedId }: Pick<SelectionRequest, 'requestedId'>,
  anchor: SelectionAnchor | null,
): boolean =>
  anchor !== null && (anchor.requestedId === requestedId || anchor.entry.item.id === requestedId)

/** Null for one without a row, whose anchor stays what it was. */
export function anchorOf(
  request: SelectionRequest,
  selected: TriageEntry | undefined,
  before: SelectionAnchor | null,
): SelectionAnchor | null {
  const { entries, view, requestedId } = request
  const index = selected ? entries.indexOf(selected) : -1
  if (!selected || index === -1) return null
  const decidedId = decidedBefore(request, selected, before)
  return { view, requestedId, entry: selected, index, isBack: false, decidedId }
}

/** What they decided about just before: forgotten once they pick another item, or another list. */
function decidedBefore(
  { entries, view, requestedId }: SelectionRequest,
  { item }: TriageEntry,
  before: SelectionAnchor | null,
): string | null {
  if (before?.view !== view || !wasOpenHere({ requestedId }, before)) return null
  const { entry, decidedId } = before
  if (item.id === entry.item.id || item.id === decidedId) return decidedId
  return entries.some((listed) => listed.item.id === entry.item.id) ? null : entry.item.id
}

/** Where a decision that was refused leads back to, from what opened by itself after it. */
export const refusedEntry = (
  entries: TriageEntry[],
  anchor: SelectionAnchor | null,
  isRefused: (entry: TriageEntry) => boolean,
): TriageEntry | undefined =>
  entries.find((entry) => entry.item.id === anchor?.decidedId && isRefused(entry))

/**
 * Where to go on in a list that Back returns to: what the address names was open when the list was
 * left, and may have been dealt with on its own page since. Its place is that of the nearest one that
 * is still there, whatever arrived above it meanwhile.
 */
export function anchorLeft(
  left: LeftSelection | null,
  { entries, view, requestedId }: SelectionRequest,
): SelectionAnchor | null {
  if (!left || left.anchor.view !== view || left.anchor.entry.item.id !== requestedId) return null
  const { anchor, order } = left
  const indexes = new Map(entries.map(({ item }, index) => [item.id, index]))
  const near = fromPlace(order, anchor.index).flatMap((id) => indexes.get(id) ?? [])
  const index = near[0] ?? anchor.index
  return { ...anchor, requestedId, index, isBack: true, decidedId: null }
}

/** What Enter opens: the row with the focus, or what is open, also once its own row is gone. */
export const entryToOpen = (
  { entries, selected }: Pick<TriageKeysInput, 'entries' | 'selected'>,
  focusedId: string | undefined,
): TriageEntry | undefined =>
  focusedId ? entries.find(({ item }) => item.id === focusedId) : selected

export const isSameAnchor = (a: SelectionAnchor, b: SelectionAnchor | null): boolean =>
  a.view === b?.view &&
  a.requestedId === b.requestedId &&
  a.entry === b.entry &&
  a.index === b.index &&
  a.decidedId === b.decidedId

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
