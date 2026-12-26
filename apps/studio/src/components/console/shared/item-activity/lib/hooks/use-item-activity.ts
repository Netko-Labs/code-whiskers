import { useQuery } from '@tanstack/react-query'
import { type TriageItemRef, triageActivityQuery } from '@/integrations/studio-api'
import { resolveScope, useMembership } from '../../../console-scope'
import { useRetryFailed } from '../../../failed-reads'
import type { ItemActivityState } from '../types'
import { newestFirst } from '../utils'

/** Every decision and comment, newest first. Those of others are not asked for: studio refuses. */
export function useItemActivity(subject: TriageItemRef): ItemActivityState {
  const { foreignOwner, isLoading } = useMembership(resolveScope(subject.scope, undefined))
  const { data, isError } = useQuery({
    ...triageActivityQuery(subject),
    enabled: !foreignOwner,
    retry: false,
  })
  const missing = isError && !isLoading ? 'failed' : 'pending'

  return {
    foreignOwner: foreignOwner ?? null,
    entries: newestFirst(data ?? []),
    status: data ? 'ready' : missing,
    retry: useRetryFailed(),
  }
}
