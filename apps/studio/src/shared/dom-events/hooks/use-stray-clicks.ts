import { useEffect } from 'react'
import { createStrayClickReader } from '../utils'

/** Keeps the second half of a double click from what the first one put under the pointer. */
export function useStrayClicks(): void {
  useEffect(() => {
    const isStray = createStrayClickReader((x, y) => document.elementFromPoint(x, y))
    const onClick = (event: MouseEvent) => {
      if (!isStray(event)) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    // On the way down, before anything on the page has heard of it.
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])
}
