import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersEnvironmentsQuery, whiskersReleasesQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../shared/console-scope'
import type { FilterOptions, IssueSearch } from '../types'
import { filterOptions } from '../utils'

function noteOf({ isPending, isLoadingError }: UseQueryResult, values: string[]) {
  if (isPending) return 'Loading…'
  if (isLoadingError) return 'The list did not load'
  return values.length === 0 ? 'No event names one yet' : undefined
}

/** Every environment an event came from, and the releases seen in this scope. */
export function useFilterOptions(search: IssueSearch): FilterOptions {
  const { projectIds } = useConsoleScope()
  const environments = useQuery({ ...whiskersEnvironmentsQuery(projectIds), retry: false })
  const releases = useQuery({ ...whiskersReleasesQuery(projectIds), retry: false })
  const values = useMemo(
    () => filterOptions(releases.data ?? [], environments.data ?? [], search),
    [releases.data, environments.data, search],
  )
  return {
    environment: { values: values.environments, note: noteOf(environments, values.environments) },
    release: { values: values.releases, note: noteOf(releases, values.releases) },
  }
}
