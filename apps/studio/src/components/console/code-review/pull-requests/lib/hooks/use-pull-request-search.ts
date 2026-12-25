import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { PullRequestSearchUpdate } from '../types'
import { nextPullRequestSearch } from '../utils'

/** Filters live in the address. Another tab is a step back can undo; narrowing one is not. */
export function usePullRequestSearch(): PullRequestSearchUpdate {
  const navigate = useNavigate()
  return useCallback(
    (patch) =>
      void navigate({
        to: '/console/pull-requests',
        search: (previous) => nextPullRequestSearch(previous, patch),
        replace: !('state' in patch),
      }),
    [navigate],
  )
}
