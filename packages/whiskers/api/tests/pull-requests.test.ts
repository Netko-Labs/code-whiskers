import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { PullRequestCursorSchema } from '@code-whiskers/whiskers-domain'

const asked: unknown[] = []
const EMPTY = {
  pullRequests: [],
  nextCursor: null,
  total: 0,
  counts: { open: 0, merged: 0, closed: 0 },
}

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  getPullRequests: async (query: unknown) => {
    asked.push(query)
    return EMPTY
  },
}))

const { reviewRoutes } = await import('../src/routes/reviews')

const get = (search: string) =>
  reviewRoutes.handle(new Request(`http://whiskers.test/v1/pull-requests${search}`))

beforeEach(() => {
  asked.length = 0
})

describe('GET /v1/pull-requests', () => {
  test('lists the open ones, fifty at a time, unless told otherwise', async () => {
    const response = await get('?state=&repository=&cursor=')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(EMPTY)
    expect(asked).toEqual([{ state: 'open', limit: 50 }])
  })

  test('takes a state, a repository, and the cursor of the page before', async () => {
    const end = {
      id: '6762076c-880a-40ba-ac33-2830f16207d5',
      updatedAt: new Date('2026-10-01T12:00:00Z'),
    }
    const cursor = PullRequestCursorSchema.encode(end)
    await get(`?state=merged&repository=acme/shop&cursor=${cursor}&limit=10`)
    expect(asked).toEqual([{ state: 'merged', repository: 'acme/shop', cursor: end, limit: 10 }])
  })

  test('refuses what it cannot answer', async () => {
    const farFuture = `?cursor=${'9'.repeat(15)}_6762076c-880a-40ba-ac33-2830f16207d5`
    for (const search of [
      '?state=draft',
      '?limit=101',
      '?cursor=2',
      farFuture,
      '?repository=shop',
    ]) {
      expect((await get(search)).status).toBe(422)
    }
    expect(asked).toEqual([])
  })
})
