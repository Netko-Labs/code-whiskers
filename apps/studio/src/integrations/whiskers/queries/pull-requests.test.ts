import { afterAll, expect, mock, spyOn, test } from 'bun:test'
import { withWindow } from '@/shared/open-window'
import { whiskersPullRequestListSchema } from '../lib'
import {
  whiskersOpenPullRequestsQuery,
  whiskersPullRequestsByRefQuery,
  whiskersPullRequestsQuery,
} from './pull-requests'

withWindow()
afterAll(() => {
  mock.restore()
})

const EMPTY = {
  pullRequests: [],
  nextCursor: null,
  total: 0,
  counts: { open: 0, merged: 0, closed: 0 },
}
const ROW = {
  id: 'p1',
  owner: 'acme',
  repo: 'shop',
  number: 1,
  title: null,
  author: null,
  state: 'open',
  isDraft: false,
  baseRef: null,
  headRef: null,
  headSha: null,
  openedAt: null,
  closedAt: null,
  mergedAt: null,
  updatedAt: '2026-10-01T12:00:00Z',
  latest: null,
  settled: null,
  pushes: 0,
}

test('a page of pull requests is asked for with its filters and the statuses this console shows', async () => {
  const asked: URL[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string) => {
    asked.push(new URL(url))
    return Response.json(EMPTY)
  }) as unknown as typeof fetch)
  const query = whiskersPullRequestsQuery({ state: 'merged', owner: 'acme', q: 'tax' })
  await query.queryFn?.({ pageParam: null } as never)
  await query.queryFn?.({ pageParam: 'ready.1_a' } as never)

  expect(asked.map(({ pathname }) => pathname)).toEqual(['/v1/pull-requests', '/v1/pull-requests'])
  expect(Object.fromEntries(asked[0]?.searchParams ?? [])).toEqual({
    state: 'merged',
    owner: 'acme',
    q: 'tax',
    status: 'pending,running,completed,failed,superseded',
    limit: '50',
  })
  expect(asked[1]?.searchParams.get('cursor')).toBe('ready.1_a')
})

test('a worker one version older, or one newer, still fills the list', () => {
  const older = whiskersPullRequestListSchema.parse({ ...EMPTY, pullRequests: [ROW] })
  expect(older.pullRequests[0]).toMatchObject({ rounds: [], pushes: 0 })
  expect(older.pullRequests[0]?.band).toBeUndefined()

  const newer = whiskersPullRequestListSchema.parse({
    ...EMPTY,
    pullRequests: [
      {
        ...ROW,
        band: 'on_hold',
        rounds: [{ reviewId: 'r1', round: 1, verdict: 'postponed' }],
      },
    ],
  })
  expect(newer.pullRequests[0]).toMatchObject({ band: null, rounds: [{ verdict: null }] })
})

/** Answers page after page: `pages` of them, each naming the next one but the last. */
function answerPages(pages: number): URL[] {
  const asked: URL[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string) => {
    asked.push(new URL(url))
    const id = `p${asked.length}`
    const nextCursor = asked.length < pages ? `after-${id}` : null
    return Response.json({ ...EMPTY, pullRequests: [{ ...ROW, id }], nextCursor })
  }) as unknown as typeof fetch)
  return asked
}

const readOpen = () => whiskersOpenPullRequestsQuery().queryFn?.({} as never)

test('the inbox reads every open pull request, not the first page of them', async () => {
  const asked = answerPages(3)
  const open = await readOpen()
  expect(open?.pulls.map(({ id }) => id)).toEqual(['p1', 'p2', 'p3'])
  expect(open?.isCut).toBe(false)
  expect(asked.map(({ searchParams }) => searchParams.get('cursor'))).toEqual([
    null,
    'after-p1',
    'after-p2',
  ])
})

test('past five hundred it stops, and says there are more', async () => {
  const asked = answerPages(9)
  expect((await readOpen())?.isCut).toBe(true)
  expect(asked).toHaveLength(5)
})

/** Answers with these rows, whatever is asked. */
function answerRows(rows: { number: number }[]): URL[] {
  const asked: URL[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string) => {
    asked.push(new URL(url))
    return Response.json({ ...EMPTY, pullRequests: rows.map((row) => ({ ...ROW, ...row })) })
  }) as unknown as typeof fetch)
  return asked
}

const readByRef = (refs: string[]) => whiskersPullRequestsByRefQuery(refs).queryFn?.({} as never)

test('pull requests are asked for by name, as many at a time as an address holds', async () => {
  const asked = answerRows([{ number: 1 }])
  const refs = Array.from({ length: 51 }, (_, index) => `acme/shop#${index + 1}`)
  const found = await readByRef(refs)
  expect(found?.isCut).toBe(false)
  expect(asked.map(({ searchParams }) => searchParams.get('refs')?.split(',').length)).toEqual([
    50, 1,
  ])
  expect(asked[0]?.searchParams.get('state')).toBe('open')

  asked.length = 0
  expect(await readByRef([])).toEqual({ pulls: [], isCut: false })
  expect(asked).toHaveLength(0)
})

test('a worker that does not know names answers with others: only those meant, and maybe not all', async () => {
  answerRows([{ number: 1 }, { number: 2 }])
  const found = await readByRef(['acme/shop#2', 'acme/shop#900'])
  expect(found?.pulls.map(({ number }) => number)).toEqual([2])
  expect(found?.isCut).toBe(true)
})
