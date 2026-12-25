import { describe, expect, test } from 'bun:test'
import { type InfiniteData, InfiniteQueryObserver, QueryClient } from '@tanstack/react-query'
import {
  WHISKERS_QUERY_KEY,
  type WhiskersIssue,
  type WhiskersIssueDetail,
  type WhiskersIssuePage,
  whiskersIssuesQuery,
} from '@/integrations/whiskers'
import {
  dropIssue,
  invalidateIssueQueries,
  patchIssueCaches,
  readIssue,
  rollbackIssues,
  snapshotRows,
  visibleIssues,
} from './cache'
import { failedIssueIds } from './requests'

const LIST_KEY = [WHISKERS_QUERY_KEY, 'issues', 'list', { status: 'all' }]
const DETAIL_KEY = [WHISKERS_QUERY_KEY, 'issue', 'b']

function issue(id: string, status: WhiskersIssue['status'] = 'unresolved'): WhiskersIssue {
  return {
    id,
    projectId: id === 'b' ? 'p2' : 'p1',
    fingerprint: id,
    title: `Issue ${id}`,
    level: 'error',
    status,
    eventCount: 1,
    userCount: 1,
    firstSeen: new Date(0),
    lastSeen: new Date(0),
    firstRelease: null,
    lastRelease: null,
    resolvedInRelease: null,
    resolvedAt: null,
    regressedAt: null,
    unarchivedAt: null,
    archivedUntil: null,
    archiveUntilEvents: null,
    archiveUntilUsers: null,
    badges: [],
    trend: [],
    culprit: null,
  }
}

function seeded() {
  const queryClient = new QueryClient()
  queryClient.setQueryData<InfiniteData<WhiskersIssuePage>>(LIST_KEY, {
    pages: [{ issues: [issue('a'), issue('b')], nextCursor: null, total: 2 }],
    pageParams: [null],
  })
  queryClient.setQueryData<Partial<WhiskersIssueDetail>>(DETAIL_KEY, { issue: issue('b') })
  return queryClient
}

const statuses = (queryClient: QueryClient) => ({
  list: queryClient
    .getQueryData<InfiniteData<WhiskersIssuePage>>(LIST_KEY)
    ?.pages[0]?.issues.map((row) => row.status),
  detail: queryClient.getQueryData<WhiskersIssueDetail>(DETAIL_KEY)?.issue.status,
})

test('an issue a list or a page already read is known before its own answer', () => {
  const queryClient = seeded()
  expect(readIssue(queryClient, 'a')?.title).toBe('Issue a')
  expect(readIssue(queryClient, 'z')).toBeUndefined()
  queryClient.removeQueries({ queryKey: LIST_KEY })
  expect(readIssue(queryClient, 'b')?.title).toBe('Issue b')
  expect(readIssue(queryClient, 'a')).toBeUndefined()
})

test('a deleted issue leaves every list that shows it, and the count over it', () => {
  const queryClient = seeded()
  const other = [...LIST_KEY, 'other']
  const page = { issues: [issue('a')], nextCursor: null, total: 1 }
  const untouched = { pages: [page], pageParams: [null] }
  queryClient.setQueryData(other, untouched)
  dropIssue(queryClient, 'b')
  expect(queryClient.getQueryData<InfiniteData<WhiskersIssuePage>>(LIST_KEY)?.pages).toEqual([page])
  expect(queryClient.getQueryData<InfiniteData<WhiskersIssuePage>>(other)).toBe(untouched)
})

test('an optimistic resolve leaves the unresolved tab; regressions keep the badge only', () => {
  const back: WhiskersIssue = { ...issue('back'), badges: ['regressed'] }
  const rows = [issue('open'), back, issue('done', 'resolved')]
  expect(visibleIssues(rows, { status: 'unresolved' })).toEqual([rows[0], back])
  expect(visibleIssues(rows, { status: 'all' })).toHaveLength(3)
  expect(visibleIssues(rows, { status: 'unresolved', isRegressed: true })).toEqual([back])
})

describe('reading a list again after a change', () => {
  const Pages = 4

  /** Every page is full and says there is another, as a long list does. */
  function longList(status: 'all' | 'unresolved') {
    const queryClient = new QueryClient()
    const query = whiskersIssuesQuery({ status, sort: 'last_seen', limit: 2 })
    const pageAt = (index: number): WhiskersIssuePage => ({
      issues: [issue(`${index}-a`), issue(`${index}-b`)],
      nextCursor: String(index + 1),
      total: 100,
    })
    queryClient.setQueryData<InfiniteData<WhiskersIssuePage, string | null>>(query.queryKey, {
      pages: Array.from({ length: Pages }, (_, index) => pageAt(index)),
      pageParams: [null, '1', '2', '3'],
    })
    const reads: (string | null)[] = []
    const stop = new InfiniteQueryObserver(queryClient, {
      ...query,
      staleTime: Number.POSITIVE_INFINITY,
      queryFn: ({ pageParam }) => {
        reads.push(pageParam)
        return pageAt(Number(pageParam ?? 0))
      },
    }).subscribe(() => {})
    const held = () => queryClient.getQueryData(query.queryKey)
    const resolve = (isResolved: (id: string) => boolean) =>
      patchIssueCaches(queryClient, (row) =>
        isResolved(row.id) ? { ...row, status: 'resolved' } : undefined,
      )
    return { queryClient, reads, held, resolve, stop }
  }

  test('only as many pages as the rows that stay need, and the count stays right', async () => {
    const list = longList('unresolved')
    list.resolve((id) => !['1-b', '3-a', '3-b'].includes(id))
    invalidateIssueQueries(list.queryClient)
    expect(list.held()?.pages.map(({ issues }) => issues.map(({ id }) => id))).toEqual([
      ['1-b', '3-a'],
      ['3-b'],
    ])
    expect(list.held()?.pages[0]?.total).toBe(95)
    await Bun.sleep(5)
    expect(list.reads).toEqual([null, '1'])
    list.stop()
  })

  test('one page when none stays, all of them when none has left', async () => {
    const emptied = longList('unresolved')
    emptied.resolve(() => true)
    invalidateIssueQueries(emptied.queryClient)
    const kept = longList('all')
    kept.resolve(() => true)
    invalidateIssueQueries(kept.queryClient)
    await Bun.sleep(5)
    expect(emptied.reads).toEqual([null])
    expect(kept.reads).toHaveLength(Pages)
    emptied.stop()
    kept.stop()
  })
})

describe('partial lifecycle failure', () => {
  const requests = [
    { scope: 'project:p1', issueIds: ['a'], status: 'resolved' as const },
    { scope: 'project:p2', issueIds: ['b'], status: 'resolved' as const },
  ]

  test('the ids of every failed scope', () => {
    const results: PromiseSettledResult<unknown>[] = [
      { status: 'fulfilled', value: {} },
      { status: 'rejected', reason: new Error('503') },
    ]
    expect(failedIssueIds(requests, results)).toEqual(['b'])
  })

  test('failed issues go back at once; the ones that landed keep the change', () => {
    const queryClient = seeded()
    const snapshot = patchIssueCaches(queryClient, (row) => issue(row.id, 'resolved'))
    expect(statuses(queryClient)).toEqual({ list: ['resolved', 'resolved'], detail: 'resolved' })
    expect([...snapshotRows(snapshot, ['b']).keys()]).toEqual(['b'])

    rollbackIssues(queryClient, snapshot, ['b'])
    expect(statuses(queryClient)).toEqual({
      list: ['resolved', 'unresolved'],
      detail: 'unresolved',
    })
  })

  test('a list on its way to a page that opened meanwhile still arrives', async () => {
    const queryClient = seeded()
    const query = whiskersIssuesQuery({ status: 'archived', sort: 'last_seen' })
    const page = Promise.withResolvers<WhiskersIssuePage>()
    const stop = new InfiniteQueryObserver(queryClient, {
      ...query,
      queryFn: () => page.promise,
    }).subscribe(() => {})
    rollbackIssues(
      queryClient,
      patchIssueCaches(queryClient, () => undefined),
      ['b'],
    )
    page.resolve({ issues: [], nextCursor: null, total: 0 })
    await Bun.sleep(5)
    expect(queryClient.getQueryData(query.queryKey)?.pages).toHaveLength(1)
    stop()
  })

  test('one that came back is still one that came back', () => {
    const queryClient = seeded()
    const [regressedAt, unarchivedAt] = [new Date(1), new Date(2)]
    patchIssueCaches(queryClient, (row) => ({
      ...row,
      badges: ['regressed', 'returned'],
      regressedAt,
      unarchivedAt,
    }))
    const before = readIssue(queryClient, 'b')
    const snapshot = patchIssueCaches(queryClient, (row) => issue(row.id, 'resolved'))
    rollbackIssues(queryClient, snapshot, ['b'])
    expect(before?.badges).toHaveLength(2)
    expect(readIssue(queryClient, 'b')).toEqual(before)
  })

  test('each cached copy keeps its own counts; only the lifecycle goes back', () => {
    const queryClient = seeded()
    queryClient.setQueryData<Partial<WhiskersIssueDetail>>(DETAIL_KEY, {
      issue: { ...issue('b'), eventCount: 99 },
    })
    const snapshot = patchIssueCaches(queryClient, (row) => ({ ...row, status: 'resolved' }))
    rollbackIssues(queryClient, snapshot, ['b'])
    const detail = queryClient.getQueryData<WhiskersIssueDetail>(DETAIL_KEY)?.issue
    const listed = queryClient
      .getQueryData<InfiniteData<WhiskersIssuePage>>(LIST_KEY)
      ?.pages[0]?.issues.find((row) => row.id === 'b')
    expect(detail?.status).toBe('unresolved')
    expect(detail?.eventCount).toBe(99)
    expect(listed?.eventCount).toBe(issue('b').eventCount)
  })
})
