import { useQuery } from '@tanstack/react-query'
import { type TriageItemRef, triageActivityQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../failed-reads'
import type { ItemActivityState } from '../types'
import { newestFirst } from '../utils'

/** Every decision and comment, newest first. */
export function useItemActivity(subject: TriageItemRef): ItemActivityState {
  const { data, isError } = useQuery({ ...triageActivityQuery(subject), retry: false })
  const missing = isError ? 'failed' : 'pending'

  return {
    entries: newestFirst(data ?? []),
    status: data ? 'ready' : missing,
    retry: useRetryFailed(),
  }
}
