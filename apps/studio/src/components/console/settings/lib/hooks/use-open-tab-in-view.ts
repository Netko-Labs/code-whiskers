import { useLocation } from '@tanstack/react-router'
import { type RefObject, useEffect, useRef } from 'react'

/** On a phone the tabs scroll sideways, and the open one can sit outside the screen. */
export function useOpenTabInView(): RefObject<HTMLElement | null> {
  const row = useRef<HTMLElement>(null)
  const pathname = useLocation({ select: (location) => location.pathname })

  useEffect(() => {
    const tab = row.current?.querySelector(`[href="${CSS.escape(pathname)}"]`)
    if (!row.current || !tab) return
    const { left, width } = tab.getBoundingClientRect()
    const view = row.current.getBoundingClientRect()
    row.current.scrollLeft += left - view.left - (view.width - width) / 2
  }, [pathname])

  return row
}
