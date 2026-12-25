import { useNavigate } from '@tanstack/react-router'
import { useListSearch } from '../../../../shared/list-search'
import type { RepositoryFilterState, RepositorySearch, RepositoryTab } from '../types'

/** What the list is narrowed to, and the ways to change that. All of it lives in the address. */
export function useRepositoryFilter({ reviews }: RepositorySearch): RepositoryFilterState {
  const navigate = useNavigate()
  const [query, setQuery] = useListSearch()

  return {
    tab: reviews ?? 'all',
    query,
    setQuery,
    openTab: (next: RepositoryTab) =>
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, reviews: next === 'all' ? undefined : next }),
      }),
  }
}
