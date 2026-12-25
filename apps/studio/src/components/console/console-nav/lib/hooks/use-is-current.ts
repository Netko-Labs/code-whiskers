import { useLocation } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { ConsoleNavItem } from '../../../shared/console-model'
import { isNavActive } from '../utils'

/** Whether a row stands for the page that is open: more than the router's prefix can tell. */
export function useIsCurrent(): (item: ConsoleNavItem) => boolean {
  const pathname = useLocation({ select: (location) => location.pathname })
  return useCallback((item) => isNavActive(item, pathname), [pathname])
}
