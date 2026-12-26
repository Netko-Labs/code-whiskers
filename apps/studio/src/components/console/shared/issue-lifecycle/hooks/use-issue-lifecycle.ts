import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  assignTriageMany,
  type IssueLifecycleInput,
  type Member,
  STUDIO_QUERY_KEY,
  setIssueLifecycle,
} from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import {
  issueTriageRef,
  patchTriageCache,
  readTriage,
  restoreTriageCache,
} from '../../console-data'
import { flash, flashFailure } from '../../flash'
import { decidedSince, handedOnSince, undoOwn } from '../../own-undo'
import type { Assignment, IssueCacheSnapshot, IssueLifecycleApi, LifecycleAction } from '../types'
import {
  applyAction,
  assignedMessage,
  assignRequests,
  changeOf,
  failedIssueIds,
  failureMessage,
  firstError,
  invalidateIssueQueries,
  lifecycleMessage,
  lifecycleRequests,
  mergeLifecycleRows,
  patchIssueCaches,
  restoreRequests,
  rollbackIssues,
} from '../utils'
import { LIFECYCLE_UNMIRRORED_NOTE } from '../values'

/** Sends every request; whatever failed goes back as it was at once, the rest stands. */
async function send(
  queryClient: QueryClient,
  change: string,
  issues: WhiskersIssue[],
  requests: IssueLifecycleInput[],
  snapshot: IssueCacheSnapshot,
  onUndo?: () => void,
): Promise<string[]> {
  const results = await Promise.allSettled(requests.map(setIssueLifecycle))
  const landed = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  const failed = failedIssueIds(requests, results)
  mergeLifecycleRows(
    queryClient,
    landed.flatMap((result) => result.issues),
  )
  if (failed.length > 0) {
    rollbackIssues(queryClient, snapshot, failed)
    flashFailure(
      failureMessage(change, { issues, failed: failed.length, error: firstError(results) }),
    )
  } else if (landed.some((result) => !result.mirrored)) flash(LIFECYCLE_UNMIRRORED_NOTE, onUndo)
  if (landed.length === 0) return failed
  // "Snoozed" and "Show done" go by what studio keeps, whether or not whiskers has heard of it.
  void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage'] })
  if (landed.every((result) => result.mirrored)) invalidateIssueQueries(queryClient)
  return failed
}

function rewrite(queryClient: QueryClient, rows: Map<string, WhiskersIssue>) {
  return patchIssueCaches(queryClient, (issue) => rows.get(issue.id))
}

async function applyLifecycle(
  queryClient: QueryClient,
  issues: WhiskersIssue[],
  action: LifecycleAction,
): Promise<string[]> {
  if (issues.length === 0) return []
  const now = new Date()
  const next = new Map(issues.map((issue) => [issue.id, applyAction(issue, action, now)]))
  const decided = issues.map((issue) => {
    const ref = issueTriageRef(issue)
    return { issue, ref, before: readTriage(queryClient, ref) }
  })
  const putBack = (own: WhiskersIssue[]) => {
    const previous = new Map(own.map((issue) => [issue.id, issue]))
    const shown = rewrite(queryClient, previous)
    void send(queryClient, 'put back', own, restoreRequests(own), shown)
  }
  const undo = () =>
    undoOwn(
      decided,
      (item) => decidedSince(queryClient, item),
      (own) => putBack(own.map(({ issue }) => issue)),
    )
  const refused = send(
    queryClient,
    changeOf(action),
    issues,
    lifecycleRequests(issues, action, now),
    rewrite(queryClient, next),
    undo,
  )
  flash(lifecycleMessage(action, issues), undo)
  return refused
}

/** Shows every new assignee at once; whatever studio refused goes back, and is counted. */
async function sendAssignments(
  queryClient: QueryClient,
  assignments: Assignment[],
): Promise<string[]> {
  const previous = new Map(
    assignments.map(({ issue, assigneeUserId }) => {
      const ref = issueTriageRef(issue)
      return [issue.id, { ref, record: patchTriageCache(queryClient, ref, { assigneeUserId }) }]
    }),
  )
  const requests = assignRequests(assignments)
  const results = await Promise.allSettled(
    requests.map(({ scope, issueIds, assigneeUserId }) =>
      assignTriageMany({ scope, itemKind: 'issue', itemRefs: issueIds }, assigneeUserId),
    ),
  )
  const failed = failedIssueIds(requests, results)
  for (const id of failed) {
    const before = previous.get(id)
    if (before) restoreTriageCache(queryClient, before.ref, before.record)
  }
  if (failed.length > 0) {
    const issues = assignments.map(({ issue }) => issue)
    flashFailure(
      failureMessage('assigned', { issues, failed: failed.length, error: firstError(results) }),
    )
  }
  if (failed.length < assignments.length) {
    void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage-activity'] })
  }
  return failed
}

async function assignLifecycle(
  queryClient: QueryClient,
  issues: WhiskersIssue[],
  member: Member | null,
): Promise<string[]> {
  if (issues.length === 0) return []
  const givenTo = member?.id ?? null
  const before = issues.map((issue) => ({
    issue,
    assigneeUserId: readTriage(queryClient, issueTriageRef(issue))?.assigneeUserId ?? null,
  }))
  const refused = sendAssignments(
    queryClient,
    issues.map((issue) => ({ issue, assigneeUserId: givenTo })),
  )
  flash(assignedMessage(issues, member), () =>
    undoOwn(
      before,
      ({ issue }) => handedOnSince(queryClient, issueTriageRef(issue), givenTo),
      (own) => void sendAssignments(queryClient, own),
    ),
  )
  return refused
}

/** Optimistic lifecycle and assignee changes, each with an undo in the console toast. */
export function useIssueLifecycle(): IssueLifecycleApi {
  const queryClient = useQueryClient()
  return useMemo(
    () => ({
      apply: (issues, action) => applyLifecycle(queryClient, issues, action),
      assign: (issues, member) => assignLifecycle(queryClient, issues, member),
    }),
    [queryClient],
  )
}
