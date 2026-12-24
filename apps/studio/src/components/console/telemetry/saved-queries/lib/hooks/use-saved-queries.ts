import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { type SavedQuery, savedQueriesQuery } from '@/integrations/studio-api'
import { useProjectName } from '../../../../shared/saved-view'
import { wordsFor } from '../utils'

/** Every view the reader can open, and each one's filters in words. */
export function useSavedQueries() {
  const query = useQuery({ ...savedQueriesQuery(), retry: false })
  const projectName = useProjectName()
  const wordsOf = useCallback((saved: SavedQuery) => wordsFor(saved, projectName), [projectName])
  return { ...query, wordsOf }
}
