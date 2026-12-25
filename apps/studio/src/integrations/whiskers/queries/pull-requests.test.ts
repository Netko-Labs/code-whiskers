import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { whiskersPullRequestListSchema } from '../lib'
import { whiskersPullRequestsQuery } from './pull-requests'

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
  const query = whiskersPullRequestsQuery({ state: 'merged', repository: 'acme/shop', q: 'tax' })
  await query.queryFn?.({ pageParam: null } as never)
  await query.queryFn?.({ pageParam: 'ready.1_a' } as never)

  expect(asked.map(({ pathname }) => pathname)).toEqual(['/v1/pull-requests', '/v1/pull-requests'])
  expect(Object.fromEntries(asked[0]?.searchParams ?? [])).toEqual({
    state: 'merged',
    repository: 'acme/shop',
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
