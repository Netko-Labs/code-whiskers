import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { type SavedQuery, savedQueriesQuery } from '@/integrations/studio-api'
import { useMembership, useOrganizationScope } from '../../../../shared/console-scope'
import { isUnanswered } from '../../../../shared/failed-reads'
import { useProjectName } from '../../../../shared/saved-view'
import type { SavedQueriesState } from '../types'
import { viewsIn, wordsFor } from '../utils'

/** What the reader can open in the organization picked, and each one's filters in words. */
export function useSavedQueries(): SavedQueriesState {
  const scope = useOrganizationScope()
  const membership = useMembership(scope)
  const query = useQuery({ ...savedQueriesQuery(), retry: false })
  const projectName = useProjectName()
  const wordsOf = useCallback((saved: SavedQuery) => wordsFor(saved, projectName), [projectName])
  return {
    scope,
    all: query.data,
    membership,
    views: viewsIn(scope, query.data ?? []),
    isLoading: isUnanswered(query),
    wordsOf,
  }
}
