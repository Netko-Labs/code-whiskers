import { queryOptions } from '@tanstack/react-query'
import { ownWrite, readPastOwnWrites } from '@/integrations/own-writes'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  createdSchema,
  type IssueLifecycleInput,
  issueLifecycleResultSchema,
  okSchema,
  recentTriageActivityListSchema,
  type TriageDecision,
  type TriageItemRef,
  type TriageItemRefs,
  triageActivityListSchema,
  triageCommentListSchema,
  triageRecordListSchema,
} from '../lib'

export const triageQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'triage'],
    queryFn: () => readPastOwnWrites(() => fetchStudio('/triage', triageRecordListSchema)),
  })

export const triageCommentsQuery = (item: TriageItemRef) =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'triage-comments', item.scope, item.itemKind, item.itemRef],
    queryFn: () =>
      fetchStudio(
        `/triage/comments?${new URLSearchParams({ scope: item.scope, itemKind: item.itemKind, itemRef: item.itemRef })}`,
        triageCommentListSchema,
      ),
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
  ownWrite(fetchStudio('/triage', okSchema, 'POST', decision))

export const assignTriage = (item: TriageItemRef, assigneeUserId: string | null) =>
  ownWrite(fetchStudio('/triage/assign', okSchema, 'POST', { ...item, assigneeUserId }))

export const assignTriageMany = (items: TriageItemRefs, assigneeUserId: string | null) =>
  ownWrite(fetchStudio('/triage/assign', okSchema, 'POST', { ...items, assigneeUserId }))

/** Studio records the decision, then mirrors it to whiskers so ingest can reopen or unarchive. */
export const setIssueLifecycle = (input: IssueLifecycleInput) =>
  ownWrite(fetchStudio('/triage/issues/lifecycle', issueLifecycleResultSchema, 'POST', input))

export const postTriageComment = (item: TriageItemRef, body: string) =>
  fetchStudio('/triage/comments', createdSchema, 'POST', { ...item, body })
