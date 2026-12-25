import { useMatch } from '@tanstack/react-router'
import { useEffect } from 'react'
import { titleFor } from '../utils'

/**
 * Names the browser tab after what a page shows, once it knows. Until then, and when it never
 * loads, the tab goes by the address and not by the page that was here before. `null` is for a part
 * inside another page, which names the tab itself.
 */
export function useTabName(name: string | null | undefined): void {
  const pathname = useMatch({ strict: false, select: (match) => match.pathname })
  useEffect(() => {
    if (name === null) return
    document.title = titleFor(pathname, name)
  }, [pathname, name])
}
