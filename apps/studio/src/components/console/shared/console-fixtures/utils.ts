import type { QueryClient } from '@tanstack/react-query'
import { type AlertRule, alertRulesQuery } from '@/integrations/alerts-api'
import {
  membersQuery,
  type TriageRecord,
  triageKey,
  triageQuery,
  type Viewer,
  viewerQuery,
} from '@/integrations/studio-api'
import {
  type WhiskersInstance,
  type WhiskersIssue,
  type WhiskersLogPattern,
  type WhiskersPullRequest,
  type WhiskersReview,
  whiskersInstanceQuery,
  whiskersIssuesQuery,
  whiskersLogPatternsQuery,
  whiskersOpenPullRequestsQuery,
  whiskersProjectsQuery,
  whiskersPullRequestsQuery,
} from '@/integrations/whiskers'
import {
  consoleItemsOf,
  doneRecords,
  heldIssueIds,
  type ItemRows,
  issueIdsOf,
  issuesById,
  WAITING_ISSUE_QUERY,
} from '../console-data'
import type { ConsoleItem } from '../console-model'
import { UNSCOPED } from '../console-scope'
import type { ConsoleSeed } from './types'

export const AT = new Date('2026-12-24T12:00:00.000Z')
const NO_ROWS: ItemRows = {
  waiting: [],
  held: [],
  pulls: [],
  patterns: [],
  rules: [],
  projects: [],
}

export const VIEWER: Viewer = {
  id: 'u-mina',
  name: 'Mina Sato',
  email: 'mina@example.test',
  githubLogin: 'mina',
  hasAccess: true,
}

/** For tests: whole rows as the client reads them, so that a test only says what it is about. */
export function issueRow(patch: Partial<WhiskersIssue> = {}): WhiskersIssue {
  return {
    id: 'issue-1',
    projectId: '1',
    fingerprint: 'f',
    title: 'TypeError: cart is undefined',
    level: 'error',
    status: 'unresolved',
    eventCount: 19,
    userCount: 0,
    firstSeen: AT,
    lastSeen: AT,
    firstRelease: null,
    lastRelease: null,
    resolvedInRelease: null,
    resolvedAt: null,
    archivedUntil: null,
    archiveUntilEvents: null,
    archiveUntilUsers: null,
    regressedAt: null,
    unarchivedAt: null,
    trend: [],
    culprit: null,
    badges: ['new'],
    ...patch,
  }
}

export function reviewRow(patch: Partial<WhiskersReview> = {}): WhiskersReview {
  return {
    id: 'review-1',
    owner: 'acme',
    repo: 'web',
    prNumber: 7,
    headSha: 'a'.repeat(40),
    headRef: 'checkout',
    title: 'Add checkout',
    author: 'ada',
    additions: 120,
    deletions: 8,
    status: 'completed',
    verdict: 'request_changes',
    summary: null,
    model: null,
    diffScope: null,
    deltaFrom: null,
    inputTokens: null,
    outputTokens: null,
    reasoningTokens: null,
    createdAt: AT,
    completedAt: AT,
    findingCount: 0,
    findingsBySeverity: { critical: 0, high: 0, medium: 0, low: 0 },
    ...patch,
  }
}

/** Reviewed once, and that review left it to a person. */
export function pullRow(patch: Partial<WhiskersPullRequest> = {}): WhiskersPullRequest {
  const latest = patch.latest === undefined ? reviewRow() : patch.latest
  return {
    id: 'pull-1',
    owner: 'acme',
    repo: 'web',
    number: 7,
    title: 'Add checkout',
    author: 'ada',
    baseRef: 'main',
    headRef: 'checkout',
    headSha: 'a'.repeat(40),
    state: 'open',
    isDraft: false,
    openedAt: AT,
    updatedAt: AT,
    closedAt: null,
    mergedAt: null,
    band: 'needs_you',
    settled: latest?.status === 'completed' ? latest : null,
    rounds: [],
    pushes: 1,
    ...patch,
    latest,
  }
}

/** Logged once in the hour that is still running. */
export function patternRow(patch: Partial<WhiskersLogPattern> = {}): WhiskersLogPattern {
  const { hourly = [0, 1] } = patch
  return {
    hash: 'feedface01',
    projectId: '1',
    service: 'checkout-api',
    pattern: 'charge <id> timed out',
    count: hourly.reduce((total, count) => total + count, 0),
    firstSeen: AT,
    lastSeen: AT,
    samples: [{ timestamp: AT, level: 'ERROR', message: 'charge ch_9 timed out' }],
    ...patch,
    hourly,
  }
}

export function ruleRow(patch: Partial<AlertRule> = {}): AlertRule {
  return {
    id: 'rule-1',
    installationId: 1,
    organization: 'acme',
    name: 'Production issues',
    triggers: ['new_issue'],
    projectIds: [],
    environment: null,
    minLevel: null,
    release: null,
    threshold: 1,
    windowMinutes: 5,
    notifyAll: true,
    destinationIds: [],
    actionIntervalMinutes: 30,
    defaultFor: null,
    state: 'firing',
    lastFiredAt: AT,
    lastEvaluatedAt: AT,
    createdAt: AT,
    updatedAt: AT,
    ...patch,
  }
}

export function triageRecord(patch: Partial<TriageRecord> = {}): TriageRecord {
  return {
    scope: 'acme/web',
    itemKind: 'review',
    itemRef: '#7',
    status: 'open',
    assigneeUserId: null,
    snoozedUntil: null,
    note: null,
    updatedAt: AT,
    ...patch,
  }
}

export const recordsOf = (...records: TriageRecord[]): Map<string, TriageRecord> =>
  new Map(records.map((record) => [triageKey(record), record]))

/** What the console makes of these rows, in the order it shows them. */
export const itemsOf = (rows: Partial<ItemRows>): ConsoleItem[] =>
  consoleItemsOf({ ...NO_ROWS, ...rows })

export function itemOf(rows: Partial<ItemRows>): ConsoleItem {
  const [item] = itemsOf(rows)
  if (!item) throw new Error('these rows make no item')
  return item
}

/** What the worker says of itself once it has stored this many reviews and events. */
export const instanceAfter = (rows: number): WhiskersInstance => ({
  telemetryRetentionDays: 7,
  errorEventRetentionDays: 90,
  databaseBytes: 1,
  stores: ['review', 'event'].map((table) => ({
    table,
    rows,
    bytes: 1,
    isEstimate: false,
    oldest: null,
  })),
  activity: {
    reviews24h: 0,
    reviews7d: 0,
    failed7d: 0,
    inFlight: 0,
    medianReviewSeconds: null,
    events24h: 0,
    events7d: 0,
  },
  reviewer: null,
})

const issuePages = (issues: WhiskersIssue[], beyond = 0) => ({
  pages: [{ issues, nextCursor: beyond > 0 ? 'next' : null, total: issues.length + beyond }],
  pageParams: [null],
})

/**
 * For the `seed` of `renderPage`: every list of the console has answered, the viewer is Mina and events
 * have arrived before.
 */
export function seedConsole(
  queryClient: QueryClient,
  { records = [], scope = UNSCOPED, beyond = 0, ...some }: ConsoleSeed = {},
): void {
  const rows = { ...NO_ROWS, ...some }
  const { projectIds } = scope
  const now = new Date()
  const waiting = whiskersIssuesQuery({ ...WAITING_ISSUE_QUERY, projectIds })
  queryClient.setQueryData(waiting.queryKey, issuePages(rows.waiting, beyond))
  for (const ids of [
    heldIssueIds(records, VIEWER.id, now),
    issueIdsOf(doneRecords(records, now)),
  ]) {
    const asked = rows.held.filter(({ id }) => ids.includes(id))
    queryClient.setQueryData(whiskersIssuesQuery(issuesById(ids)).queryKey, issuePages(asked))
  }
  queryClient.setQueryData(whiskersOpenPullRequestsQuery().queryKey, {
    pulls: rows.pulls.filter(({ state }) => state === 'open'),
    isCut: false,
  })
  const counts = { open: 0, merged: 0, closed: 0 }
  queryClient.setQueryData(whiskersPullRequestsQuery({ state: 'all' }).queryKey, {
    pages: [{ pullRequests: rows.pulls, nextCursor: null, total: rows.pulls.length, counts }],
    pageParams: [null],
  })
  queryClient.setQueryData(whiskersLogPatternsQuery(projectIds).queryKey, rows.patterns)
  queryClient.setQueryData(alertRulesQuery().queryKey, rows.rules)
  queryClient.setQueryData(triageQuery().queryKey, records)
  queryClient.setQueryData(whiskersProjectsQuery().queryKey, rows.projects)
  queryClient.setQueryData(whiskersInstanceQuery().queryKey, instanceAfter(1))
  queryClient.setQueryData(viewerQuery().queryKey, VIEWER)
  queryClient.setQueryData(membersQuery().queryKey, [])
}
