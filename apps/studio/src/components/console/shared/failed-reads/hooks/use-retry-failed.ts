import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { retryFailed } from '../utils'

/** One outage breaks several reads at once, so every "Try again" on a page repairs all of them. */
export function useRetryFailed(): () => void {
  const queryClient = useQueryClient()
  return useCallback(() => void retryFailed(queryClient), [queryClient])
}
