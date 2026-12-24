import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  createdSchema,
  okSchema,
  type SavedQueryInput,
  type SavedQueryPatch,
  savedQueryListSchema,
} from '../lib'

export const savedQueriesQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'saved-queries'],
    queryFn: () => fetchStudio('/saved-queries', savedQueryListSchema),
  })

export const createSavedQuery = (input: SavedQueryInput) =>
  fetchStudio('/saved-queries', createdSchema, 'POST', input)

/** A new filter in `params` replaces the whole saved one. */
export const updateSavedQuery = (id: string, patch: SavedQueryPatch) =>
  fetchStudio(`/saved-queries/${id}`, okSchema, 'PATCH', patch)

export const deleteSavedQuery = (id: string) =>
  fetchStudio(`/saved-queries/${id}`, okSchema, 'DELETE')
