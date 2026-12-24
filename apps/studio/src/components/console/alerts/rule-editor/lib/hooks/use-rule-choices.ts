import { useQuery } from '@tanstack/react-query'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { byName } from '../../../shared/rule-names'
import type { RuleChoices } from '../types'

/** What a rule of one organization can watch and tell. */
export function useRuleChoices(installationId: number | null): RuleChoices {
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const owner = orgs.data?.find((org) => org.installationId === installationId)?.login.toLowerCase()

  return {
    installations: orgs.data ?? [],
    projects: projects.data?.filter(
      ({ repository }) => !repository || repository.split('/')[0]?.toLowerCase() === owner,
    ),
    destinations: destinations.data
      ?.filter((destination) => destination.installationId === installationId)
      .sort(byName),
    retry: () => {
      if (projects.isError) void projects.refetch()
      if (destinations.isError) void destinations.refetch()
    },
  }
}
