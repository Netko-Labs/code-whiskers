import { useQuery } from '@tanstack/react-query'
import { repositoriesQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../failed-reads'
import type { RepositoryChoice } from '../types'
import { repositoryListStateOf, repositoryOptionsOf } from '../utils'

/** What a project can be linked to; `linked` is what it is linked to now. */
export function useRepositoryChoice(linked: string | null = null): RepositoryChoice {
  const retry = useRetryFailed()
  const { data, isError } = useQuery({ ...repositoriesQuery(), retry: false })
  return {
    options: repositoryOptionsOf(data ?? [], linked),
    state: repositoryListStateOf(data, isError),
    retry,
  }
}
