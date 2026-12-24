import { useQuery, useQueryClient } from '@tanstack/react-query'
import { recheckAccess } from '@/integrations/auth'
import { STUDIO_QUERY_KEY, syncGithub } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import type { AccessCheck } from '../types'
import { checkStateOf } from '../utils'
import { ACCESS_CHECK_STALE_MS } from '../values'

/**
 * Asks GitHub where this person belongs, then studio whether that is enough: on arrival, when they
 * come back to the tab, and whenever they press the button. The worker decides how often GitHub is
 * really asked, so every question can be a fresh one.
 */
export function useAccessCheck(): AccessCheck {
  const queryClient = useQueryClient()
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({
    queryKey: [STUDIO_QUERY_KEY, 'access-check'],
    queryFn: async () => {
      const result = await syncGithub({ isFresh: true })
      await recheckAccess(queryClient)
      return result
    },
    staleTime: ACCESS_CHECK_STALE_MS,
    gcTime: 0,
    retry: false,
  })

  return {
    state: checkStateOf(data, error),
    isChecking: isFetching,
    checkedAt: dataUpdatedAt > 0 ? new Date(dataUpdatedAt) : null,
    waiting: data?.waiting ?? [],
    reason: error ? `Not checked: ${failureReason(error)}` : null,
    checkAgain: () => void refetch(),
  }
}
