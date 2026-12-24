import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { whiskersPullRequestReviewsQuery, whiskersReviewsQuery } from './reviews'

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
afterAll(() => {
  mock.restore()
  Reflect.deleteProperty(globalThis, 'window')
})

test('the console asks for every status it can show, a replaced push included', async () => {
  const asked: URL[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string) => {
    asked.push(new URL(url))
    return Response.json(asked.length === 1 ? [] : { pushes: [], findings: [] })
  }) as unknown as typeof fetch)

  const context = {} as never
  await whiskersReviewsQuery().queryFn?.(context)
  await whiskersPullRequestReviewsQuery('a-review').queryFn?.(context)

  expect(asked.map(({ pathname }) => pathname)).toEqual([
    '/v1/reviews',
    '/v1/reviews/a-review/pull-request',
  ])
  for (const { searchParams } of asked) {
    expect(searchParams.get('status')).toBe('pending,running,completed,failed,superseded')
  }
})
