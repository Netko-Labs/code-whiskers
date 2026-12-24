import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { IssueSearchUpdate, SavedIssueView } from '../types'
import { cleanIssueSearch } from '../utils'
import { LIST_PATHS } from '../values'

/** Filters live in the address. Another tab is a step back can undo; narrowing one is not. */
export function useIssueSearch({ kind, search }: SavedIssueView): IssueSearchUpdate {
  const navigate = useNavigate()
  return useCallback(
    (patch) =>
      void navigate({
        to: LIST_PATHS[kind],
        search: cleanIssueSearch({ ...search, ...patch }),
        replace: !('status' in patch),
      }),
    [navigate, kind, search],
  )
}
