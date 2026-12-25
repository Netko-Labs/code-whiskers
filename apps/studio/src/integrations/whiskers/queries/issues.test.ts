import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import type { IssueListParams, IssueSort } from '../lib'
import { whiskersIssuesQuery, whiskersIssueTotalQuery } from './issues'

const HOUR = 3_600_000
/** What whiskers itself allows in one request: a longer `ids` is a 400. */
const MAX_IDS_LENGTH = 4_000
const MAX_LIMIT = 100

const idOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** The higher the number, the newer the issue; every issue has as many events as its number. */
const row = (n: number) => ({
  id: idOf(n),
  projectId: '1',
  fingerprint: String(n),
  title: `Issue ${n}`,
  level: 'error',
  status: 'unresolved',
  eventCount: n,
  userCount: 0,
  firstSeen: new Date(n * HOUR).toISOString(),
  lastSeen: new Date(n * HOUR).toISOString(),
  firstRelease: null,
  lastRelease: null,
  resolvedInRelease: null,
  resolvedAt: null,
  archivedUntil: null,
  archiveUntilEvents: null,
  archiveUntilUsers: null,
  regressedAt: null,
  badges: [],
  trend: [],
  culprit: null,
})

const realFetch = globalThis.fetch
let requests: URLSearchParams[] = []

function whiskers(input: URL | string): Promise<Response> {
  const { searchParams } = new URL(input)
  requests.push(searchParams)
  const ids = searchParams.get('ids')
  const limit = Number(searchParams.get('limit'))
  if ((ids?.length ?? 0) > MAX_IDS_LENGTH || limit > MAX_LIMIT) {
    return Promise.resolve(new Response('{}', { status: 400 }))
  }
  const rows = (ids?.split(',') ?? []).map((id) => row(Number(id.slice(-12))))
  rows.sort((a, b) => b.eventCount - a.eventCount)
  return Promise.resolve(
    Response.json({ issues: rows.slice(0, limit), nextCursor: null, total: rows.length }),
  )
}

const numbersOf = (issues: { eventCount: number }[] | undefined) => issues?.map((i) => i.eventCount)

const query = (count: number, sort: IssueSort = 'last_seen', limit = 50): IssueListParams => ({
  status: 'unresolved',
  sort,
  limit,
  // Interleaved, so no batch holds a contiguous part of the answer.
  ids: Array.from({ length: count }, (_, i) => idOf(((i * 7) % count) + 1)),
})

beforeEach(() => {
  requests = []
  Reflect.set(globalThis, 'window', { location: { origin: 'https://studio.test' } })
  Reflect.set(globalThis, 'fetch', whiskers)
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window')
  Reflect.set(globalThis, 'fetch', realFetch)
})

test('what waits is the worker’s to say: it is not looked for among the newest', async () => {
  const waiting: IssueListParams = { status: 'unresolved', sort: 'last_seen', isWaiting: true }
  for (const params of [waiting, { ...waiting, isRegressed: true }]) {
    await new QueryClient().fetchInfiniteQuery(whiskersIssuesQuery(params))
  }
  const [all, back] = requests.map((search) => Object.fromEntries(search))
  expect(all).toMatchObject({ status: 'unresolved', sort: 'last_seen', attention: 'true' })
  expect(back).toEqual({ ...all, regressed: 'true' })
})

describe('issues picked by id', () => {
  test.each<IssueSort>(['last_seen', 'events'])(
    'more ids than one request carries still read as one list, page by page (%s)',
    async (sort) => {
      const { pages } = await new QueryClient().fetchInfiniteQuery({
        ...whiskersIssuesQuery(query(250, sort)),
        pages: 5,
      })
      const seen = pages.flatMap((page) => numbersOf(page.issues) ?? [])
      expect(seen).toEqual(Array.from({ length: 250 }, (_, i) => 250 - i))
      expect(pages.map((page) => page.total)).toEqual([250, 250, 250, 250, 250])
      expect(pages.at(-1)?.nextCursor).toBeNull()
    },
  )

  test('a part that holds the whole first hundred gives all of it, on later pages too', async () => {
    const newestFirst = Array.from({ length: 250 }, (_, i) => 250 - i)
    const { pages } = await new QueryClient().fetchInfiniteQuery({
      ...whiskersIssuesQuery({ ...query(250), ids: newestFirst.map(idOf) }),
      pages: 5,
    })
    expect(pages.flatMap((page) => numbersOf(page.issues) ?? [])).toEqual(newestFirst)
    expect(requests.slice(-3).map((search) => search.get('limit'))).toEqual(['100', '100', '100'])
  })

  test('the total of a long set reads no more than one row of each part', async () => {
    const total = await new QueryClient().fetchQuery(whiskersIssueTotalQuery(query(150)))
    expect(total).toBe(150)
    expect(requests.map((search) => search.get('limit'))).toEqual(['1', '1'])
  })

  test('who reads fewer of the same issues leaves the longer list alone', async () => {
    const client = new QueryClient()
    const long = whiskersIssuesQuery(query(60))
    await client.fetchInfiniteQuery(long)
    await client.fetchInfiniteQuery(whiskersIssuesQuery(query(60, 'last_seen', 10)))
    expect(client.getQueryData(long.queryKey)?.pages[0]?.issues).toHaveLength(50)
  })

  test('a short set is one request, and an empty one is none', async () => {
    const client = new QueryClient()
    await client.fetchInfiniteQuery(whiskersIssuesQuery(query(3)))
    expect(requests).toHaveLength(1)
    const empty = await client.fetchInfiniteQuery(whiskersIssuesQuery(query(0)))
    expect(requests).toHaveLength(1)
    expect(empty.pages[0]?.issues).toEqual([])
  })
})
