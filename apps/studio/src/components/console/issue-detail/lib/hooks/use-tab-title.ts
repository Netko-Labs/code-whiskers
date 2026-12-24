import { useEffect } from 'react'

/**
 * Names the browser tab after what is on screen; the route's own title only knows the kind of page.
 * Nothing to put back: leaving renders the next route's title over it.
 */
export function useTabTitle(title: string | null): void {
  useEffect(() => {
    if (title) document.title = `${title} · CodeWhiskers`
  }, [title])
}
