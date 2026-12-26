import { useQuery } from '@tanstack/react-query'
import type { AlertRule } from '@/integrations/alerts-api'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { byName, isProjectOf } from '../../../shared/rule-names'
import type { RuleChoices } from '../types'

/** What a rule of one organization can watch and tell, and what a stored one watches already. */
export function useRuleChoices(installationId: number | null, rule: AlertRule | null): RuleChoices {
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const owner = orgs.data?.find((org) => org.installationId === installationId)
  const login = owner?.login ?? rule?.organization
  const watched = rule && rule.installationId === installationId ? rule.projectIds : []

  return {
    isOwnerReadFailed: orgs.isLoadingError,
    canAddDestination: !!owner,
    installations: orgs.data ?? [],
    projects: projects.data?.filter(
      (project) => isProjectOf(login, project) || watched.includes(project.id),
    ),
    destinations: destinations.data
      ?.filter((destination) => destination.installationId === installationId)
      .sort(byName),
    retry: useRetryFailed(),
  }
}
