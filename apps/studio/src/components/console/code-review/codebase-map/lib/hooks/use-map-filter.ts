import { useNavigate } from '@tanstack/react-router'
import { useListSearch } from '../../../../shared/list-search'
import type { CodebaseMapSearch, MapFilterState } from '../types'

/** What narrows the map, as the address has it. */
export function useMapFilter({ blocking }: CodebaseMapSearch): MapFilterState {
  const navigate = useNavigate()
  const [query, setQuery] = useListSearch()
  const setBlocking = (next: '1' | undefined) =>
    void navigate({ to: '.', search: (previous) => ({ ...previous, blocking: next }) })

  return {
    isBlockingOnly: !!blocking,
    query,
    isFiltered: !!blocking || query.trim() !== '',
    setQuery,
    toggleBlocking: () => setBlocking(blocking ? undefined : '1'),
    clear: () => {
      setQuery('')
      if (blocking) setBlocking(undefined)
    },
  }
}
