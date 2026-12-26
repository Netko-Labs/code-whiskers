import { type RefObject, useEffect } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import { addressesFrom, historyKey, noteVisit, rowAt } from '../utils'

/** What the row that each entry of the history was left at opens, and the rows around it. */
const leftAt = new Map<string, string[]>()

function noteRowIn(list: HTMLElement): void {
  if (!list.contains(document.activeElement)) return
  const addresses = addressesFrom(list)
  if (addresses.length > 0) noteVisit(leftAt, historyKey(window.history.state), addresses)
}

/**
 * Back from what a row opened is back on that row, as on a page the browser kept itself. One that
 * was dealt with there is gone from the list: then it is the row that took its place.
 */
export function useWayBack(
  ref: RefObject<HTMLElement | null>,
  mayFocus: (row: HTMLElement) => boolean,
): void {
  useEffect(() => {
    const list = ref.current
    if (!list) return
    const row = rowAt(list, leftAt.get(historyKey(window.history.state)) ?? [])
    if (row && isFocusAdrift() && mayFocus(row)) row.focus({ preventScroll: true })

    const note = () => noteRowIn(list)
    list.addEventListener('focusin', note)
    return () => list.removeEventListener('focusin', note)
  }, [ref, mayFocus])

  // A row that opens beside its list replaces the address, and with it the entry it was noted for.
  useEffect(() => {
    if (ref.current) noteRowIn(ref.current)
  })
}
