import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { type ApiKey, apiKeyListSchema, createdKeySchema, okSchema } from '../lib'

export const apiKeysQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'keys'],
    queryFn: () => fetchStudio('/keys', apiKeyListSchema),
  })

export const createApiKey = (name: string, scope: ApiKey['scope']) =>
  fetchStudio('/keys', createdKeySchema, 'POST', { name, scope })

export const revokeApiKey = (id: string) => fetchStudio(`/keys/${id}`, okSchema, 'DELETE')
