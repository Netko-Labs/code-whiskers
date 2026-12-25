import { useNavigate } from '@tanstack/react-router'
import { useCallback, useMemo, useState } from 'react'
import { useOutage } from '../../../shared/outage'
import { useConsoleStore } from '../../../use-console-store'
import type { Palette, PaletteCommand } from '../types'
import { groupCommands, pageCommands, searchTrouble } from '../utils'
import { usePaletteActions } from './use-palette-actions'
import { usePaletteSearch } from './use-palette-search'

const PAGES = pageCommands()

/** Everything the menu leads to, and whether what was typed has been looked for everywhere. */
export function usePalette(): Palette {
  const navigate = useNavigate()
  const isOpen = useConsoleStore((s) => s.isPaletteOpen)
  const [query, setQuery] = useState('')
  const { commands, isSearching, failed } = usePaletteSearch(query)
  const actions = usePaletteActions(isOpen)
  const outage = useOutage()

  const open = useCallback(
    ({ target }: PaletteCommand) => {
      useConsoleStore.getState().setPaletteOpen(false)
      if ('act' in target) target.act()
      else if ('href' in target) window.open(target.href, '_blank', 'noreferrer')
      else void navigate(target)
    },
    [navigate],
  )

  return {
    isOpen,
    query,
    setQuery,
    sections: useMemo(
      () => groupCommands([...commands, ...PAGES, ...actions]),
      [commands, actions],
    ),
    isSearching,
    trouble: searchTrouble(failed, outage),
    open,
  }
}
