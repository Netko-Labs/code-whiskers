import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { repositoriesQuery } from '@/integrations/studio-api'
import { pausedSlugsOf } from '../utils'

/** Empty until the repositories are known: nothing is called paused on a guess. */
export function usePausedRepositories(): ReadonlySet<string> {
  const { data } = useQuery({ ...repositoriesQuery(), retry: false })
  return useMemo(() => pausedSlugsOf(data), [data])
}
