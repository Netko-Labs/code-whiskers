import { describe, expect, mock, test } from 'bun:test'
import type { ReviewRequest } from '@code-whiskers/whiskers-service'

let request: ReviewRequest

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  requestReview: async () => request,
}))

const { reviewRoutes } = await import('../src/routes/reviews')

const rerun = () =>
  reviewRoutes.handle(
    new Request('http://whiskers.test/v1/reviews/rerun', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ owner: 'acme', repo: 'shop', prNumber: 41 }),
    }),
  )

describe('POST /v1/reviews/rerun', () => {
  test('a review that started', async () => {
    request = { state: 'started', message: 'Reviewing 9f3013a.' }
    const response = await rerun()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ queued: true, ...request })
  })

  test.each([
    ['running', 409],
    ['paused', 409],
    ['closed', 409],
    ['unreachable', 503],
  ] as const)(
    'no review started, state %s: the sentence is the error a console shows',
    async (state, code) => {
      request = { state, message: `Not now: ${state}.` }
      const response = await rerun()
      expect(response.status).toBe(code)
      expect(await response.json()).toEqual({ error: request.message, ...request })
    },
  )
})
