import { type RefObject, useLayoutEffect, useRef } from 'react'

/**
 * For buttons that are there only while something is unsaved. They arrive with the first change, so
 * what has the focus then is the field that changed; pressing one takes it away with the focus in it,
 * and whoever is on the keyboard goes on from that field.
 */
export function useBackToField(): RefObject<HTMLDivElement | null> {
  const buttons = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const field = document.activeElement
    const own = buttons.current
    return () => {
      const pressed = document.activeElement
      const isLeaving = own?.contains(pressed) && pressed?.matches(':focus-visible')
      if (isLeaving && field instanceof HTMLElement) field.focus()
    }
  }, [])

  return buttons
}
