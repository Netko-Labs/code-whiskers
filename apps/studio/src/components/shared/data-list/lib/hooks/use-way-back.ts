import { type RefObject, useEffect } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import { historyKey, isFocusIn, noteVisit, rowAt, stopsIn } from '../utils'

/** The address of the row each entry of the history was left at. */
const leftAt = new Map<string, string>()

/** Back from what a row opened is back on that row, as on a page the browser kept itself. */
export function useWayBack(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const list = ref.current
    if (!list) return
    const address = leftAt.get(historyKey(window.history.state))
    if (address && isFocusAdrift()) rowAt(list, address)?.focus({ preventScroll: true })

    const note = () => {
      const opens = stopsIn(list).find(isFocusIn)?.getAttribute('href')
      if (opens) noteVisit(leftAt, historyKey(window.history.state), opens)
    }
    list.addEventListener('focusin', note)
    return () => list.removeEventListener('focusin', note)
  }, [ref])
}
