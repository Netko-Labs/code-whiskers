import { useQuery } from '@tanstack/react-query'
import { type TriageItemRef, triageActivityQuery } from '@/integrations/studio-api'
import { resolveScope, useMembership } from '../../../console-scope'
import type { ItemActivityState } from '../types'
import { newestFirst } from '../utils'

/** Every decision and comment, newest first. Those of others are not asked for: studio refuses. */
export function useItemActivity(subject: TriageItemRef): ItemActivityState {
  const { foreignOwner, isFailed, retry } = useMembership(resolveScope(subject.scope, undefined))
  const { data, isError } = useQuery({
    ...triageActivityQuery(subject),
    enabled: foreignOwner === null,
    retry: false,
  })
  const missing = isFailed
    ? 'owner-failed'
    : isError && foreignOwner === null
      ? 'failed'
      : 'pending'

  return {
    foreignOwner: foreignOwner ?? null,
    entries: newestFirst(data ?? []),
    status: data ? 'ready' : missing,
    retry,
  }
}
