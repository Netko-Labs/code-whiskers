import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { IssueListKind, IssueSearchUpdate } from '../types'
import { nextIssueSearch } from '../utils'
import { LIST_PATHS } from '../values'

/** Filters live in the address. Another tab is a step back can undo; narrowing one is not. */
export function useIssueSearch(kind: IssueListKind): IssueSearchUpdate {
  const navigate = useNavigate()
  return useCallback(
    (patch) =>
      void navigate({
        to: LIST_PATHS[kind],
        search: (previous) => nextIssueSearch(previous, patch),
        replace: !('status' in patch),
      }),
    [navigate, kind],
  )
}
