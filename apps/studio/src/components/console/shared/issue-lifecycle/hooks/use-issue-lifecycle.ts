import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { countOf } from '@/components/shared/stats'
import {
  assignTriageMany,
  type IssueLifecycleInput,
  type Member,
  STUDIO_QUERY_KEY,
  setIssueLifecycle,
} from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { useConsoleStore } from '../../../use-console-store'
import {
  issueTriageRef,
  patchTriageCache,
  readTriage,
  restoreTriageCache,
} from '../../console-data'
import type { Assignment, IssueCacheSnapshot, IssueLifecycleApi, LifecycleAction } from '../types'
import {
  applyAction,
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
  restoreIssueCaches,
  restoreRequests,
  rollbackIssues,
} from '../utils'
import { LIFECYCLE_UNMIRRORED_NOTE } from '../values'

const flash = (message: string, onUndo?: () => void) =>
  useConsoleStore.getState().flash(message, onUndo)

const flashFailure = (message: string) => useConsoleStore.getState().flashFailure(message)

/** Sends every request; whatever failed goes back as it was at once, the rest stands. */
async function send(
  queryClient: QueryClient,
  change: string,
  requests: IssueLifecycleInput[],
  snapshot: IssueCacheSnapshot,
  onUndo?: () => void,
) {
  const results = await Promise.allSettled(requests.map(setIssueLifecycle))
  const landed = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  const failed = failedIssueIds(requests, results)
  const asked = requests.reduce((count, request) => count + request.issueIds.length, 0)
  const words = () =>
    failureMessage(change, { failed: failed.length, asked, error: firstError(results) })
  if (landed.length === 0) {
    restoreIssueCaches(queryClient, snapshot)
    flashFailure(words())
    return
  }
  mergeLifecycleRows(
    queryClient,
    landed.flatMap((result) => result.issues),
  )
  if (failed.length > 0) {
    rollbackIssues(queryClient, snapshot, failed)
    flashFailure(words())
  } else if (landed.some((result) => !result.mirrored)) flash(LIFECYCLE_UNMIRRORED_NOTE, onUndo)
  // "Snoozed" and "Show done" go by what studio keeps, whether or not whiskers has heard of it.
  void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage'] })
  if (landed.every((result) => result.mirrored)) invalidateIssueQueries(queryClient)
}

function rewrite(queryClient: QueryClient, rows: Map<string, WhiskersIssue>) {
  return patchIssueCaches(queryClient, (issue) => rows.get(issue.id))
}

function applyLifecycle(
  queryClient: QueryClient,
  issues: WhiskersIssue[],
  action: LifecycleAction,
) {
  if (issues.length === 0) return
  const now = new Date()
  const next = new Map(issues.map((issue) => [issue.id, applyAction(issue, action, now)]))
  const previous = new Map(issues.map((issue) => [issue.id, issue]))
  const undo = () =>
    void send(queryClient, 'put back', restoreRequests(issues), rewrite(queryClient, previous))
  void send(
    queryClient,
    changeOf(action),
    lifecycleRequests(issues, action, now),
    rewrite(queryClient, next),
    undo,
  )
  flash(lifecycleMessage(action, issues), undo)
}

/** Shows every new assignee at once; whatever studio refused goes back, and is counted. */
async function sendAssignments(queryClient: QueryClient, assignments: Assignment[]) {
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
    const asked = assignments.length
    flashFailure(
      failureMessage('assigned', { failed: failed.length, asked, error: firstError(results) }),
    )
  }
  if (failed.length < assignments.length) {
    void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage-activity'] })
  }
}

function assignLifecycle(queryClient: QueryClient, issues: WhiskersIssue[], member: Member | null) {
  if (issues.length === 0) return
  const before = issues.map((issue) => ({
    issue,
    assigneeUserId: readTriage(queryClient, issueTriageRef(issue))?.assigneeUserId ?? null,
  }))
  void sendAssignments(
    queryClient,
    issues.map((issue) => ({ issue, assigneeUserId: member?.id ?? null })),
  )
  const what = issues.length === 1 ? 'the issue' : countOf(issues.length, 'issue')
  flash(member ? `Assigned ${what} to ${member.name}` : `Unassigned ${what}`, () => {
    void sendAssignments(queryClient, before)
  })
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
