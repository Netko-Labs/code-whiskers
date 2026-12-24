import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  createdSchema,
  deliverySchema,
  type IntegrationInput,
  type IntegrationPatch,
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

/** Leave `url` out to keep the one studio holds. */
export const updateIntegration = (id: string, patch: IntegrationPatch) =>
  fetchStudio(`/integrations/${id}`, createdSchema, 'PATCH', patch)

export const testIntegration = (id: string) =>
  fetchStudio(`/integrations/${id}/test`, deliverySchema, 'POST', {})

export const deleteIntegration = (id: string) =>
  fetchStudio(`/integrations/${id}`, okSchema, 'DELETE')
