import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { whiskersPullRequestListSchema } from '../lib'
import { whiskersOpenPullRequestsQuery, whiskersPullRequestsQuery } from './pull-requests'

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
afterAll(() => {
  mock.restore()
  Reflect.deleteProperty(globalThis, 'window')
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
