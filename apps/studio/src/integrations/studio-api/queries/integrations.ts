import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  createdSchema,
  deliverySchema,
  type IntegrationInput,
  integrationListSchema,
  okSchema,
} from '../lib'

export const integrationsQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'integrations'],
    queryFn: () => fetchStudio('/integrations', integrationListSchema),
  })

export const createIntegration = (input: IntegrationInput) =>
  fetchStudio('/integrations', createdSchema, 'POST', input)

export const testIntegration = (id: string) =>
  fetchStudio(`/integrations/${id}/test`, deliverySchema, 'POST', {})

export const deleteIntegration = (id: string) =>
  fetchStudio(`/integrations/${id}`, okSchema, 'DELETE')
