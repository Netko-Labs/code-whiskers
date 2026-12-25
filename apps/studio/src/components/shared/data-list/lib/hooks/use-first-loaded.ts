import { useCallback, useEffect, useRef } from 'react'
import { isFocusAdrift } from '@/shared/dom-events'
import { lastRowAbove, stopBelow } from '../utils'

/**
 * "Load more" goes with the last page it brought, and the keyboard would start over at the top of the
 * window. It goes on with the first row of that page instead, which stands where the button was.
 */
export function useFirstLoaded(): (button: HTMLElement) => void {
  const last = useRef<HTMLElement | undefined>(undefined)

  useEffect(
    () => () => {
      queueMicrotask(() => {
        if (!last.current || !isFocusAdrift()) return
        stopBelow(document.body, last.current)?.focus({ preventScroll: true })
      })
    },
    [],
  )

  return useCallback((button) => {
    last.current = lastRowAbove(document.body, button)
  }, [])
}
