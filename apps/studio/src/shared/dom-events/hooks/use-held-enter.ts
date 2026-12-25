import { useEffect } from 'react'
import { isHeldEnter } from '../utils'

/** Has a key held down press once, whatever the first press put under it. */
export function useHeldEnter(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isHeldEnter(event)) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    // On the way down, before anything on the page has heard of it.
    document.addEventListener('keydown', onKeyDown, { capture: true })
    return () => document.removeEventListener('keydown', onKeyDown, { capture: true })
  }, [])
}
