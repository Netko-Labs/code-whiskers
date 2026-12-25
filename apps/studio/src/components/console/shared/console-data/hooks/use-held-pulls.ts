import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { TriageRecord } from '@/integrations/studio-api'
import {
  type OpenPullRequests,
  type WhiskersPullRequest,
  whiskersPullRequestsByRefQuery,
} from '@/integrations/whiskers'
import type { SourceQuery } from '../types'
import { answerOf, heldPullRefs, refsBeyond } from '../utils'

const NONE: WhiskersPullRequest[] = []

/**
 * What the list of open ones left out of the pull requests the viewer owns or somebody snoozed. A
 * list that has all of them answers for itself, and nothing more is asked.
 */
export function useHeldPulls(
  records: TriageRecord[] | undefined,
  viewerId: string | undefined,
  now: Date,
  open: SourceQuery & { data?: OpenPullRequests },
): { rows: WhiskersPullRequest[]; source: SourceQuery } {
  const refs = useMemo(
    () => refsBeyond(open.data, heldPullRefs(records ?? [], viewerId, now)),
    [records, viewerId, now, open.data],
  )
  const isAsked = refs.length > 0
  const query = useQuery({
    ...whiskersPullRequestsByRefQuery(refs),
    enabled: isAsked,
    retry: false,
  })
  if (!isAsked) return { rows: NONE, source: open }
  return { rows: query.data?.pulls ?? NONE, source: answerOf(query, query.data?.isCut) }
}
