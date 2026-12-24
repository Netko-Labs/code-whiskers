import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { createdSchema, okSchema, type SavedQueryInput, savedQueryListSchema } from '../lib'

export const savedQueriesQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'saved-queries'],
    queryFn: () => fetchStudio('/saved-queries', savedQueryListSchema),
  })

export const createSavedQuery = (input: SavedQueryInput) =>
  fetchStudio('/saved-queries', createdSchema, 'POST', input)

export const renameSavedQuery = (id: string, name: string) =>
  fetchStudio(`/saved-queries/${id}`, okSchema, 'PATCH', { name })

export const deleteSavedQuery = (id: string) =>
  fetchStudio(`/saved-queries/${id}`, okSchema, 'DELETE')
