import type { GroupRows, RovingMove, RowPlace } from './types'
import {
  ADDRESSES_KEPT,
  FOCUSABLE_ROW,
  ITEM_SELECTOR,
  LONGEST_HISTORY,
  OPEN_ROW,
  ROW_SELECTOR,
} from './values'

/** Clamps at both ends: Linear-style lists stop at the edge rather than wrap. */
export function nextIndex(current: number, move: RovingMove, length: number): number {
  if (length === 0) return -1
  if (move === 'first') return 0
  if (move === 'last') return length - 1
  if (current < 0) return move === 1 ? 0 : length - 1
  return Math.min(length - 1, Math.max(0, current + move))
}

/** The first `limit` rows over all groups, in their order. */
export function firstRows<Group, Row>(
  groups: Group[],
  rowsOf: (group: Group) => Row[],
  limit: number,
): GroupRows<Group, Row>[] {
  let left = limit
  return groups.flatMap((group) => {
    const rows = rowsOf(group).slice(0, left)
    left -= rows.length
    return rows.length > 0 ? [{ group, rows }] : []
  })
}

const allRowsIn = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>(ROW_SELECTOR),
]

const isLink = (row: HTMLElement) => row.matches(FOCUSABLE_ROW)

/** The row with whatever sits beside its link; focus on it is on the row and on nothing to press. */
const itemOf = (row: HTMLElement) => row.closest<HTMLElement>(ITEM_SELECTOR) ?? row

export const rowsIn = (container: HTMLElement): HTMLElement[] => allRowsIn(container).filter(isLink)

/** A row may hold a link for a wide list and a button for a narrow one: only one of them is drawn. */
const firstControlIn = (row: HTMLElement) =>
  [...row.querySelectorAll<HTMLElement>(FOCUSABLE_ROW)].find((control) => control.checkVisibility())

/** Where the keys land, row by row: on its link, else on its first control, else on its text. */
export function stopsIn(container: HTMLElement): HTMLElement[] {
  return allRowsIn(container).map((row) =>
    isLink(row) ? row : (firstControlIn(row) ?? itemOf(row)),
  )
}

/** A row's switch or button sits beside its link: with focus on one of them you are still there. */
export const isFocusIn = (row: HTMLElement): boolean => itemOf(row).contains(document.activeElement)

export function placeIn(container: HTMLElement): RowPlace | null {
  const rows = allRowsIn(container)
  const index = rows.findIndex(isFocusIn)
  const held = document.activeElement
  return index !== -1 && held ? { held, rows, index } : null
}

/** The one at `index`, then all below it, then all above it: the nearest first on either side. */
export const fromPlace = <Row>(rows: Row[], index: number): Row[] => [
  ...rows.slice(index),
  ...rows.slice(0, index).reverse(),
]

/** The same row while it is in the list, else the next one down that still is, else up. */
function indexInPlace(rows: HTMLElement[], place: RowPlace): number {
  const kept = fromPlace(place.rows, place.index).find((row) => rows.includes(row))
  return kept ? rows.indexOf(kept) : 0
}

export function rowInPlace(container: HTMLElement, place: RowPlace): HTMLElement | undefined {
  const rows = allRowsIn(container)
  const kept = rows[indexInPlace(rows, place)]
  return kept && itemOf(kept)
}

/** Where the keys enter a list: the row it was left at, else its tab stop. */
export function entryOf(container: HTMLElement, place: RowPlace | null): HTMLElement | undefined {
  const stops = stopsIn(container)
  if (place) return stops[indexInPlace(allRowsIn(container), place)]
  return stops.find(({ tabIndex }) => tabIndex === 0) ?? stops[0]
}

const addressOf = (stop: HTMLElement | undefined) => stop?.getAttribute('href') ?? undefined

/** What the row with the focus opens, then what the rows around it do; none for one without a link. */
export function addressesFrom(container: HTMLElement): string[] {
  const stops = stopsIn(container)
  const index = stops.findIndex(isFocusIn)
  if (!addressOf(stops[index])) return []
  return fromPlace(stops, index)
    .slice(0, ADDRESSES_KEPT)
    .flatMap((stop) => addressOf(stop) ?? [])
}

/** The row that opens the first of these that is still in the list. */
export function rowAt(container: HTMLElement, addresses: string[]): HTMLElement | undefined {
  const rows = new Map(stopsIn(container).map((stop) => [addressOf(stop), stop]))
  return addresses.map((address) => rows.get(address)).find((row) => row !== undefined)
}

/** Whether what this row opens is open beside the list. */
export const isOpenRow = (item: HTMLElement): boolean =>
  item.matches(OPEN_ROW) || item.querySelector(OPEN_ROW) !== null

export const lastRowAbove = (container: HTMLElement, button: Node): HTMLElement | undefined =>
  allRowsIn(container)
    .filter((row) => row.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING)
    .at(-1)

export function stopBelow(container: HTMLElement, row: HTMLElement): HTMLElement | undefined {
  const index = allRowsIn(container).indexOf(row)
  return index === -1 ? undefined : stopsIn(container)[index + 1]
}

/** The router's name for an entry of the history: kept by Back, new on every visit. */
export function historyKey(state: unknown): string {
  return state && typeof state === 'object' && '__TSR_key' in state ? String(state.__TSR_key) : ''
}

/** Keeps the latest visits, as far back as Back can go. */
export function noteVisit<Place>(visits: Map<string, Place>, key: string, place: Place): void {
  visits.delete(key)
  visits.set(key, place)
  const [oldest] = visits.keys()
  if (visits.size > LONGEST_HISTORY && oldest !== undefined) visits.delete(oldest)
}

/** One tab stop per list: the focused row, else the selected one, else the first. */
export function syncTabStops(rows: HTMLElement[]): void {
  const focused = rows.find(isFocusIn)
  const selected = rows.find((row) => row.dataset.selected === 'true')
  const stop = focused ?? selected ?? rows[0]
  for (const row of rows) row.tabIndex = row === stop ? 0 : -1
}
