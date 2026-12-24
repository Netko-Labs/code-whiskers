import { useQuery } from '@tanstack/react-query'
import { integrationsQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { RuleNames } from '../types'
import { isUnanswered, namesOf } from '../utils'

/** Turns the ids a rule holds into the names people gave them. */
export function useRuleNames(): RuleNames {
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  return {
    isLoading: isUnanswered(projects) || isUnanswered(destinations),
    projects: projects.data,
    destinations: destinations.data,
    namesOf: (rule) => namesOf(rule, projects.data, destinations.data),
    retry: () => {
      if (projects.isError) void projects.refetch()
      if (destinations.isError) void destinations.refetch()
    },
  }
}
