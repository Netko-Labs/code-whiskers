import { useLocation } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { keepStoredList, readStoredList } from '@/shared/stored-list'
import { openedFirst, projectAt } from '../project-items'
import { OPENED_PROJECTS_KEY } from '../values'

/** The projects this browser opened or narrowed the console to, the last one first. */
export function useOpenedProjects(): string[] {
  const [opened, setOpened] = useState<string[]>([])
  const current = useLocation({ select: ({ pathname, search }) => projectAt(pathname, search) })

  useEffect(() => {
    const kept = readStoredList(OPENED_PROJECTS_KEY)
    const next = current ? openedFirst(kept, current) : kept
    if (current) keepStoredList(OPENED_PROJECTS_KEY, next)
    setOpened(next)
  }, [current])

  return opened
}
