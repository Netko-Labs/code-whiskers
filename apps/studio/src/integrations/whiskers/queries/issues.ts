import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { readPastOwnWrites } from '@/integrations/own-writes'
import { inBatches } from '@/shared/batches'
import { fetchWhiskers } from '../client'
import {
  ISSUE_ID_BATCH,
  ISSUE_PAGE_SIZE,
  type IssueListParams,
  type IssuePeriod,
  mergeIssuePages,
  type ProjectScope,
  params,
  REFRESH_ENVIRONMENTS_MS,
  scopeKey,
  WHISKERS_QUERY_KEY,
  type WhiskersIssuePage,
  whiskersEnvironmentsSchema,
  whiskersIssueDetailSchema,
  whiskersIssuePageSchema,
} from '../lib'

const EMPTY_ISSUE_PAGE: WhiskersIssuePage = { issues: [], nextCursor: null, total: 0 }

function issueListKey({ projectIds, ids, ...filters }: IssueListParams) {
  return { ...filters, scope: scopeKey(projectIds), ids: ids?.join(',') ?? null }
}

function fetchIssuePage(query: IssueListParams, cursor: string | null, limit: number) {
  const search = params({
    projectId: query.projectIds?.join(','),
    status: query.status,
    environment: query.environment,
    release: query.release,
    q: query.q,
    sort: query.sort,
    ids: query.ids?.join(','),
    attention: query.isWaiting ? 'true' : undefined,
    regressed: query.isRegressed ? 'true' : undefined,
    returned: query.isReturned ? 'true' : undefined,
    cursor: cursor ?? undefined,
    limit: String(limit),
  })
  return fetchWhiskers(`/issues${search}`, whiskersIssuePageSchema)
}

/**
 * More ids than one request carries. No batch can add more than `end` rows to the first `end` of
 * the whole list, so reading that many of each and sorting them again gives the right page. An id is
 * one row, so `ISSUE_ID_BATCH` rows are all of a batch. The cursor is the row to go on from.
 */
async function readIssueBatches(
  query: IssueListParams,
  batches: string[][],
  offset: number,
  limit: number,
) {
  const end = offset + limit
  const pages = await Promise.all(
    batches.map((ids) => fetchIssuePage({ ...query, ids }, null, Math.min(end, ISSUE_ID_BATCH))),
  )
  return mergeIssuePages(pages, query.sort, { offset, end })
}

function readIssuePage(query: IssueListParams, cursor: string | null, limit: number) {
  if (query.projectIds?.length === 0 || query.ids?.length === 0) {
    return Promise.resolve(EMPTY_ISSUE_PAGE)
  }
  const batches = inBatches(query.ids ?? [], ISSUE_ID_BATCH)
  return batches.length > 1
    ? readIssueBatches(query, batches, Number(cursor ?? 0), limit)
    : fetchIssuePage(query, cursor, limit)
}

/**
 * Cursor pages of issues; a filter change keeps the old rows on screen until the new ones land. The
 * size is in the key: two readers of one entry would cut each other's list on every refresh.
 */
export const whiskersIssuesQuery = ({ limit = ISSUE_PAGE_SIZE, ...query }: IssueListParams) =>
  infiniteQueryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'issues', 'list', { ...issueListKey(query), limit }],
    queryFn: ({ pageParam }) => readPastOwnWrites(() => readIssuePage(query, pageParam, limit)),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  })

/** Only the `total`: one row is the cheapest page that still carries it. */
export const whiskersIssueTotalQuery = (query: IssueListParams) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'issues', 'total', issueListKey(query)],
    queryFn: () => readIssuePage(query, null, 1).then((page) => page.total),
  })

/** Another period keeps the old numbers up until its own land; another issue starts empty. */
export const whiskersIssueQuery = (issueId: string, period: IssuePeriod) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'issue', issueId, period],
    queryFn: () => {
      const offset = String(new Date().getTimezoneOffset())
      const path = `/issues/${encodeURIComponent(issueId)}${params({ period, offset })}`
      return readPastOwnWrites(() => fetchWhiskers(path, whiskersIssueDetailSchema))
    },
    placeholderData: (previous, query) => (query?.queryKey[2] === issueId ? previous : undefined),
  })

/** Every environment events came from. Not under `issues`: a new event rarely brings a new one. */
export const whiskersEnvironmentsQuery = (projectIds?: ProjectScope) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'environments', scopeKey(projectIds)],
    queryFn: async () => {
      if (projectIds?.length === 0) return []
      const search = params({ projectId: projectIds?.join(',') })
      const { environments } = await fetchWhiskers(
        `/issues/environments${search}`,
        whiskersEnvironmentsSchema,
      )
      return environments
    },
  })

/** What the stored events of each project name, or null while the worker is from before it said. */
export const whiskersProjectEnvironmentsQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'project-environments'],
    queryFn: async () => {
      const { projects } = await fetchWhiskers('/issues/environments', whiskersEnvironmentsSchema)
      return projects ?? null
    },
    meta: { refreshEveryMs: REFRESH_ENVIRONMENTS_MS },
  })
