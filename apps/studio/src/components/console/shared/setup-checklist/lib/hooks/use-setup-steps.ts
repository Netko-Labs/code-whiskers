import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertRulesQuery } from '@/integrations/alerts-api'
import {
  instanceQuery,
  integrationsQuery,
  memoryQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { whiskersInstanceQuery } from '@/integrations/whiskers'
import type { SetupStep } from '../types'
import { isAlerting, setupStepsOf } from '../utils'

export function useSetupSteps(): SetupStep[] {
  const { data: organizations } = useQuery({ ...organizationsQuery(), retry: false })
  const { data: repositories } = useQuery({ ...repositoriesQuery(), retry: false })
  const { data: worker } = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const { data: destinations } = useQuery({ ...integrationsQuery(), retry: false })
  const { data: rules } = useQuery({ ...alertRulesQuery(), retry: false })
  const { data: notes } = useQuery({ ...memoryQuery(), retry: false })
  const { data: instance } = useQuery({ ...instanceQuery(), retry: false })

  return useMemo(
    () =>
      setupStepsOf({
        organizations: organizations?.length,
        repositories: repositories?.length,
        stores: worker?.stores,
        destinations: destinations?.length,
        rules: rules?.filter(isAlerting).length,
        notes: notes?.length,
        installUrl: instance?.githubApp.installUrl,
      }),
    [organizations, repositories, worker, destinations, rules, notes, instance],
  )
}
