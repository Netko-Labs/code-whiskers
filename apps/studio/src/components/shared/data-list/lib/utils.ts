import type { RovingMove, RowPlace } from './types'
import { FOCUSABLE_ROW, ROW_SELECTOR } from './values'

/** Clamps at both ends: Linear-style lists stop at the edge rather than wrap. */
export function nextIndex(current: number, move: RovingMove, length: number): number {
  if (length === 0) return -1
  if (move === 'first') return 0
  if (move === 'last') return length - 1
  if (current < 0) return move === 1 ? 0 : length - 1
  return Math.min(length - 1, Math.max(0, current + move))
}

const allRowsIn = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>(ROW_SELECTOR),
]

const isLink = (row: HTMLElement) => row.matches(FOCUSABLE_ROW)

/** The row with whatever sits beside its link; focus on it is on the row and on nothing to press. */
const itemOf = (row: HTMLElement) => row.closest<HTMLElement>('[role="listitem"]') ?? row

export const rowsIn = (container: HTMLElement): HTMLElement[] => allRowsIn(container).filter(isLink)

/** Where the keys land, row by row: on its link, else on its first control, else on its text. */
export function stopsIn(container: HTMLElement): HTMLElement[] {
  return allRowsIn(container).map((row) =>
    isLink(row) ? row : (row.querySelector<HTMLElement>(FOCUSABLE_ROW) ?? itemOf(row)),
  )
}

/** A row's switch or button sits beside its link: with focus on one of them you are still there. */
export const isFocusIn = (row: HTMLElement): boolean => itemOf(row).contains(document.activeElement)

export function placeIn(container: HTMLElement): RowPlace | null {
  const rows = allRowsIn(container)
  const index = rows.findIndex(isFocusIn)
  const row = rows[index]
  return row && document.activeElement ? { held: document.activeElement, row, index } : null
}

/** The same row while it is in the list, else the one that took its place, or the last. */
export function rowInPlace(
  container: HTMLElement,
  { row, index }: RowPlace,
): HTMLElement | undefined {
  const rows = allRowsIn(container)
  const kept = rows.includes(row) ? row : rows[Math.min(index, rows.length - 1)]
  return kept && itemOf(kept)
}

/** One tab stop per list: the focused row, else the selected one, else the first. */
export function syncTabStops(rows: HTMLElement[]): void {
  const focused = rows.find(isFocusIn)
  const selected = rows.find((row) => row.dataset.selected === 'true')
  const stop = focused ?? selected ?? rows[0]
  for (const row of rows) row.tabIndex = row === stop ? 0 : -1
}
