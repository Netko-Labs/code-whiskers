import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import {
  instanceQuery,
  instanceReviewerQuery,
  integrationsQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import {
  whiskersInstanceQuery,
  whiskersProjectsQuery,
  whiskersReviewsQuery,
} from '@/integrations/whiskers'
import { setupStepsOf } from '../steps'
import type { SetupStep } from '../types'
import { failedReviewOf } from '../utils'

export function useSetupSteps(): SetupStep[] {
  const { data: organizations } = useQuery({ ...organizationsQuery(), retry: false })
  const { data: repositories } = useQuery({ ...repositoriesQuery(), retry: false })
  const { data: reviewer } = useQuery({ ...instanceReviewerQuery(), retry: false })
  const { data: worker } = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const { data: reviews } = useQuery({ ...whiskersReviewsQuery(), retry: false })
  const { data: projects } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const { data: destinations } = useQuery({ ...integrationsQuery(), retry: false })
  const { data: rules } = useQuery({ ...alertRulesQuery(), retry: false })
  const { data: instance } = useQuery({ ...instanceQuery(), retry: false })

  return setupStepsOf({
    organizations,
    repositories: repositories?.length,
    reviewer,
    reviews: worker?.activity,
    failedReview: failedReviewOf(reviews),
    projects,
    destinations,
    rules,
    installUrl: instance?.githubApp.installUrl,
  })
}
