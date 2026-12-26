import { useQuery } from '@tanstack/react-query'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { byName, isProjectOf } from '../../../shared/rule-names'
import type { RuleChoices } from '../types'

/** What a rule of one organization can watch and tell. */
export function useRuleChoices(installationId: number | null, storedOwner?: string): RuleChoices {
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const owner = orgs.data?.find((org) => org.installationId === installationId)

  return {
    isOwnerReadFailed: orgs.isLoadingError,
    canAddDestination: !!owner,
    installations: orgs.data ?? [],
    projects: projects.data?.filter((project) => isProjectOf(owner?.login ?? storedOwner, project)),
    destinations: destinations.data
      ?.filter((destination) => destination.installationId === installationId)
      .sort(byName),
    retry: useRetryFailed(),
  }
}
