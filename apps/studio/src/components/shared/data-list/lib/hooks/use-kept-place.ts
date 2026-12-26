import { type RefObject, useEffect, useRef } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import type { RowPlace } from '../types'
import { placeIn, rowInPlace } from '../utils'

/**
 * Retiring a note takes its row off the list, an undo its button off the row, and focus with it.
 * It then stays at that place: on the row, not on its link or button, so a key held down acts once.
 */
export function useKeptPlace(
  ref: RefObject<HTMLElement | null>,
  mayFocus: (row: HTMLElement) => boolean,
): RefObject<RowPlace | null> {
  const place = useRef<RowPlace | null>(null)

  useEffect(() => {
    const container = ref.current
    const keep = () => {
      place.current = container && placeIn(container)
    }
    container?.addEventListener('focusin', keep)
    return () => container?.removeEventListener('focusin', keep)
  }, [ref])

  useEffect(() => {
    if (!ref.current || !place.current || !isFocusAdrift()) return
    if (place.current.held.isConnected) return
    const row = rowInPlace(ref.current, place.current)
    if (row && mayFocus(row)) row.focus({ preventScroll: true })
  })

  return place
}
