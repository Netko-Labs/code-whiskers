import { queryOptions } from '@tanstack/react-query'
import { ownWrite, readPastOwnWrites } from '@/integrations/own-writes'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  createdSchema,
  type IssueLifecycleInput,
  issueDeletionResultSchema,
  issueLifecycleResultSchema,
  okSchema,
  recentTriageActivityListSchema,
  type TriageDecision,
  type TriageItemRef,
  type TriageItemRefs,
  triageActivityListSchema,
  triageKey,
  triageRecordListSchema,
} from '../lib'

export const triageQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'triage'],
    queryFn: () => readPastOwnWrites(() => fetchStudio('/triage', triageRecordListSchema)),
  })

/** Under `triage-activity`, so the realtime map that refreshes an item's timeline refreshes this. */
export const recentTriageActivityQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'triage-activity', 'recent'],
    queryFn: () => fetchStudio('/triage/activity/recent', recentTriageActivityListSchema),
  })

export const triageActivityQuery = (item: TriageItemRef) =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'triage-activity', item.scope, item.itemKind, item.itemRef],
    queryFn: () =>
      fetchStudio(
        `/triage/activity?${new URLSearchParams({ scope: item.scope, itemKind: item.itemKind, itemRef: item.itemRef })}`,
        triageActivityListSchema,
      ),
  })

/** Records the decision in studio so the reviewer sees it on the next push. */
export const recordTriage = (decision: TriageDecision) =>
  ownWrite([triageKey(decision)], () => fetchStudio('/triage', okSchema, 'POST', decision))

export const assignTriage = (item: TriageItemRef, assigneeUserId: string | null) =>
  ownWrite([triageKey(item)], () =>
    fetchStudio('/triage/assign', okSchema, 'POST', { ...item, assigneeUserId }),
  )

export const assignTriageMany = (items: TriageItemRefs, assigneeUserId: string | null) => {
  const about = items.itemRefs.map((itemRef) => triageKey({ ...items, itemRef }))
  return ownWrite(about, () =>
    fetchStudio('/triage/assign', okSchema, 'POST', { ...items, assigneeUserId }),
  )
}

/** Studio records the decision, then mirrors it to whiskers so ingest can reopen or unarchive. */
export const setIssueLifecycle = (input: IssueLifecycleInput) =>
  ownWrite(input.issueIds, () =>
    fetchStudio('/triage/issues/lifecycle', issueLifecycleResultSchema, 'POST', input),
  )

/** With its events and all that was decided and written about it; nothing brings it back. */
export const deleteIssue = ({ scope, itemRef: issueId }: TriageItemRef) =>
  ownWrite([issueId], () =>
    fetchStudio('/triage/issues/delete', issueDeletionResultSchema, 'POST', { scope, issueId }),
  )

export const postTriageComment = (item: TriageItemRef, body: string) =>
  fetchStudio('/triage/comments', createdSchema, 'POST', { ...item, body })
