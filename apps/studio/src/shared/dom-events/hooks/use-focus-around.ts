import { useCallback, useEffect, useRef } from 'react'
import { focusableAround, isFocusAdrift } from '../utils'

/** Saying yes often takes away the row that asked, and the keyboard would start over at the top. */
export function useFocusAround(): (asker: Element | null) => void {
  const around = useRef<HTMLElement[]>([])

  useEffect(
    () => () => {
      // Afterwards, because a `DataList` the row stood in keeps the place by itself.
      queueMicrotask(() => {
        if (!isFocusAdrift()) return
        around.current.find((place) => place.isConnected)?.focus({ preventScroll: true })
      })
    },
    [],
  )

  return useCallback((asker) => {
    around.current = focusableAround(asker)
  }, [])
}
