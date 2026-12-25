import { beforeEach, describe, expect, test } from 'bun:test'
import { PullRequestCursorSchema } from '@code-whiskers/whiskers-domain'
import { fakeService } from './support/service'

const asked: unknown[] = []
const EMPTY = {
  pullRequests: [],
  nextCursor: null,
  total: 0,
  counts: { open: 0, merged: 0, closed: 0 },
  bands: { needs_you: 0, in_loop: 0, ready: 0, unread: 0 },
}

await fakeService({
  getPullRequests: async (query: unknown) => {
    asked.push(query)
    return EMPTY
  },
})

const { reviewRoutes } = await import('../src/routes/reviews')

const get = (search: string) =>
  reviewRoutes.handle(new Request(`http://whiskers.test/v1/pull-requests${search}`))

beforeEach(() => {
  asked.length = 0
})

describe('GET /v1/pull-requests', () => {
  test('lists the open ones, fifty at a time, unless told otherwise', async () => {
    const response = await get('?state=&repository=&q=&author=&cursor=')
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

  test('takes a search, a person, and the band a page of open ones ended in', async () => {
    const end = {
      band: 'in_loop' as const,
      id: '6762076c-880a-40ba-ac33-2830f16207d5',
      updatedAt: new Date('2026-10-01T12:00:00Z'),
    }
    const cursor = PullRequestCursorSchema.encode(end)
    expect(cursor).toBe(`in_loop.${end.updatedAt.getTime()}_${end.id}`)
    await get(`?q=%20tax%23418%20&author=ana&cursor=${cursor}`)
    expect(asked).toEqual([{ state: 'open', q: 'tax#418', author: 'ana', cursor: end, limit: 50 }])
  })

  test('takes pull requests by name, in any case, as many as a page holds', async () => {
    const refs = encodeURIComponent('Acme/Shop#418,acme/api#7')
    await get(`?refs=${refs}`)
    expect(asked).toEqual([{ state: 'open', refs: ['acme/shop#418', 'acme/api#7'], limit: 50 }])
    const some = (count: number) =>
      encodeURIComponent(Array.from({ length: count }, (_, number) => `a/b#${number}`).join())
    expect((await get(`?refs=${some(100)}`)).status).toBe(200)
    expect((await get(`?refs=${some(101)}`)).status).toBe(422)
  })

  test('refuses what it cannot answer', async () => {
    const farFuture = `?cursor=${'9'.repeat(15)}_6762076c-880a-40ba-ac33-2830f16207d5`
    for (const search of [
      '?state=draft',
      '?limit=101',
      '?cursor=2',
      '?cursor=soon.1_6762076c-880a-40ba-ac33-2830f16207d5',
      farFuture,
      '?repository=shop',
      '?refs=acme/shop',
      `?refs=${encodeURIComponent('acme/shop#1,')}`,
    ]) {
      expect((await get(search)).status).toBe(422)
    }
    expect(asked).toEqual([])
  })
})
