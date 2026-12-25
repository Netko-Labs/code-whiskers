import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { TriageRecord } from '@/integrations/studio-api'
import { type WhiskersIssue, whiskersIssuesQuery } from '@/integrations/whiskers'
import type { SourceQuery } from '../types'
import { answerOf, heldIssueIds, issuesById, issuesOf } from '../utils'

/** Every issue the viewer owns or somebody snoozed, whatever the worker thinks of it. */
export function useHeldIssues(
  records: TriageRecord[] | undefined,
  viewerId: string | undefined,
  now: Date,
): { rows: WhiskersIssue[]; source: SourceQuery } {
  const ids = useMemo(() => heldIssueIds(records ?? [], viewerId, now), [records, viewerId, now])
  const query = useInfiniteQuery({
    ...whiskersIssuesQuery(issuesById(ids)),
    retry: false,
  })
  const rows = useMemo(() => issuesOf(query.data), [query.data])
  return { rows, source: answerOf(query) }
}
