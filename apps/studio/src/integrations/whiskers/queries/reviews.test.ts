import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { rerunReview, whiskersPullRequestReviewsQuery, whiskersReviewsQuery } from './reviews'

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

test('asking for a review again says what came of it, in the words of the worker', async () => {
  const target = { owner: 'acme', repo: 'web', prNumber: 7 }
  const answers = [
    Response.json({ queued: true, state: 'started', message: 'abc1234 is waiting for its turn.' }),
    Response.json({ queued: true }),
    Response.json({ error: 'This pull request is closed.' }, { status: 409 }),
  ]
  spyOn(globalThis, 'fetch').mockImplementation((async () =>
    answers.shift()) as unknown as typeof fetch)

  expect((await rerunReview(target)).message).toBe('abc1234 is waiting for its turn.')
  expect((await rerunReview(target)).message).toBeUndefined()
  await expect(rerunReview(target)).rejects.toThrow('This pull request is closed.')
})
