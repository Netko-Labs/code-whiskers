import { type SyntheticEvent, useCallback, useLayoutEffect, useRef } from 'react'
import type { CoverFocus } from '../types'

/**
 * On a phone the detail replaces the list, which would drop focus on the page. Focus goes to the way
 * back when the detail covers the list, and returns to the row it was opened from.
 */
export function useCoverFocus(isCovered: boolean): CoverFocus {
  const listRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const openedFrom = useRef<HTMLElement | null>(null)
  const wasCovered = useRef(isCovered)

  // Safari doesn't focus a link on tap, so the row is remembered from the event, not from focus.
  const rememberRow = useCallback((event: SyntheticEvent<HTMLElement>) => {
    if (event.target instanceof Element) {
      openedFrom.current = event.target.closest<HTMLElement>('a, button')
    }
  }, [])

  useLayoutEffect(() => {
    if (wasCovered.current === isCovered) return
    wasCovered.current = isCovered
    const row = openedFrom.current
    const target = isCovered ? backRef.current : row?.isConnected ? row : listRef.current
    target?.focus({ preventScroll: true })
  }, [isCovered])

  return { listRef, backRef, rememberRow }
}
