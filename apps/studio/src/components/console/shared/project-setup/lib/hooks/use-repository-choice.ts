import { useQuery } from '@tanstack/react-query'
import { repositoriesQuery } from '@/integrations/studio-api'
import type { RepositoryChoice } from '../types'
import { repositoryListStateOf, repositoryOptionsOf } from '../utils'

/** What a project can be linked to; `linked` is what it is linked to now. */
export function useRepositoryChoice(linked: string | null = null): RepositoryChoice {
  const { data, isError, refetch } = useQuery({ ...repositoriesQuery(), retry: false })
  return {
    options: repositoryOptionsOf(data ?? [], linked),
    state: repositoryListStateOf(data, isError),
    retry: () => void refetch(),
  }
}
