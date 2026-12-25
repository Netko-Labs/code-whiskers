import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import { isBeingWritten } from '@/integrations/own-writes'
import { type IssueLifecycle, STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import {
  type IssueListParams,
  WHISKERS_QUERY_KEY,
  type WhiskersIssue,
  type WhiskersIssueDetail,
  type WhiskersIssuePage,
} from '@/integrations/whiskers'
import { inBatches } from '@/shared/batches'
import type { IssueCacheSnapshot } from '../types'

const LIST_KEY = [WHISKERS_QUERY_KEY, 'issues', 'list']
const DETAIL_KEY = [WHISKERS_QUERY_KEY, 'issue']

const cachedIssues = (queryClient: QueryClient): IssueCacheSnapshot => [
  ...queryClient.getQueriesData<InfiniteData<WhiskersIssuePage>>({ queryKey: LIST_KEY }),
  ...queryClient.getQueriesData<WhiskersIssueDetail>({ queryKey: DETAIL_KEY }),
]

/** What a list already read of an issue, so its page can paint before its own answer lands. */
export function readIssue(queryClient: QueryClient, issueId: string): WhiskersIssue | undefined {
  return snapshotRows(cachedIssues(queryClient), [issueId]).get(issueId)
}

/**
 * Rewrites the matching rows in every cached issue list and detail, and returns what was there so
 * a failed write can put it back.
 */
export function patchIssueCaches(
  queryClient: QueryClient,
  update: (issue: WhiskersIssue) => WhiskersIssue | undefined,
): IssueCacheSnapshot {
  const snapshot = cachedIssues(queryClient)
  const swap = (issue: WhiskersIssue) => update(issue) ?? issue
  queryClient.setQueriesData<InfiniteData<WhiskersIssuePage>>({ queryKey: LIST_KEY }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({ ...page, issues: page.issues.map(swap) })),
        }
      : data,
  )
  queryClient.setQueriesData<WhiskersIssueDetail>({ queryKey: DETAIL_KEY }, (data) =>
    data ? { ...data, issue: swap(data.issue) } : data,
  )
  return snapshot
}

/** The rows the snapshot held for these ids, from whichever cache saw each first. */
export function snapshotRows(
  snapshot: IssueCacheSnapshot,
  ids: string[],
): Map<string, WhiskersIssue> {
  const wanted = new Set(ids)
  const rows = new Map<string, WhiskersIssue>()
  for (const [, data] of snapshot) {
    const issues = !data
      ? []
      : 'pages' in data
        ? data.pages.flatMap((page) => page.issues)
        : [data.issue]
    for (const issue of issues) {
      if (wanted.has(issue.id) && !rows.has(issue.id)) rows.set(issue.id, issue)
    }
  }
  return rows
}

/**
 * Puts only these issues' lifecycle back as it was, and none that was changed again meanwhile. Each
 * cached copy keeps its own counts and trend — a list page and the detail can hold the same issue
 * read at different times.
 */
export function rollbackIssues(
  queryClient: QueryClient,
  snapshot: IssueCacheSnapshot,
  ids: string[],
): void {
  const refused = ids.filter((id) => !isBeingWritten(id))
  const rows = snapshotRows(snapshot, refused)
  patchIssueCaches(queryClient, (issue) => {
    const before = rows.get(issue.id)
    return before ? { ...issue, ...lifecycleOf(before) } : undefined
  })
}

function lifecycleOf(issue: WhiskersIssue): Partial<WhiskersIssue> {
  const {
    status,
    resolvedInRelease,
    resolvedAt,
    archivedUntil,
    archiveUntilEvents,
    archiveUntilUsers,
    regressedAt,
    unarchivedAt,
    badges,
  } = issue
  return {
    status,
    resolvedInRelease,
    resolvedAt,
    archivedUntil,
    archiveUntilEvents,
    archiveUntilUsers,
    regressedAt,
    unarchivedAt,
    badges,
  }
}

/**
 * Whiskers' answer is the truth for the fields it computes, like the release a resolve waits on. One
 * about an issue that was changed again meanwhile is old news.
 */
export function mergeLifecycleRows(queryClient: QueryClient, rows: IssueLifecycle[]): void {
  const byId = new Map(rows.filter(({ id }) => !isBeingWritten(id)).map((row) => [row.id, row]))
  if (byId.size === 0) return
  patchIssueCaches(queryClient, (issue) => {
    const row = byId.get(issue.id)
    return row ? { ...issue, ...row } : undefined
  })
}

/** Rows that still belong in a list: an optimistic resolve leaves the Unresolved tab at once. */
export function visibleIssues(
  issues: WhiskersIssue[],
  { status, isRegressed }: Pick<IssueListParams, 'status' | 'isRegressed'>,
): WhiskersIssue[] {
  return issues.filter(
    (issue) =>
      (status === 'all' || issue.status === status) &&
      (!isRegressed || issue.badges.includes('regressed')),
  )
}

/**
 * A list is read again as many pages as it holds. The ones its rows have left go first, or a
 * thousand resolved issues would cost ten reads now, and ten more with every change after.
 */
function dropEmptiedPages(queryClient: QueryClient): void {
  const lists = queryClient.getQueriesData<InfiniteData<WhiskersIssuePage>>({ queryKey: LIST_KEY })
  for (const [key, data] of lists) {
    const first = data?.pages[0]
    if (!data || !first) continue
    const params = key.at(-1) as Required<IssueListParams>
    const loaded = data.pages.flatMap((page) => page.issues)
    const shown = visibleIssues(loaded, params)
    const batches = shown.length > 0 ? inBatches(shown, params.limit) : [[]]
    if (batches.length >= data.pages.length) continue
    const total = first.total - (loaded.length - shown.length)
    queryClient.setQueryData<InfiniteData<WhiskersIssuePage>>(key, {
      pages: batches.map((issues) => ({ ...first, issues, total })),
      pageParams: data.pageParams.slice(0, batches.length),
    })
  }
}

/** The lists stop showing a deleted issue now, not after their next read. */
export function dropIssue(queryClient: QueryClient, issueId: string): void {
  const isAnother = ({ id }: WhiskersIssue) => id !== issueId
  queryClient.setQueriesData<InfiniteData<WhiskersIssuePage>>({ queryKey: LIST_KEY }, (data) => {
    if (!data || data.pages.every(({ issues }) => issues.every(isAnother))) return undefined
    const pages = data.pages.map((page) => ({
      ...page,
      issues: page.issues.filter(isAnother),
      total: page.total - 1,
    }))
    return { ...data, pages }
  })
}

export function invalidateIssueQueries(queryClient: QueryClient): void {
  dropEmptiedPages(queryClient)
  void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY, 'issues'] })
  void queryClient.invalidateQueries({ queryKey: DETAIL_KEY })
  void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage-activity'] })
}
