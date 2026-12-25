import { useCallback, useEffect, useState } from 'react'
import { keepStoredList, readStoredList } from '@/shared/stored-list'
import type { CollapsedGroups } from '../types'
import { NAV_COLLAPSED_KEY } from '../values'

/** Which sidebar groups are folded — a per-browser preference, so it lives in localStorage. */
export function useCollapsedGroups(): CollapsedGroups {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => setCollapsed(new Set(readStoredList(NAV_COLLAPSED_KEY))), [])

  const toggle = useCallback((label: string) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      keepStoredList(NAV_COLLAPSED_KEY, next)
      return next
    })
  }, [])

  return { collapsed, toggle }
}
