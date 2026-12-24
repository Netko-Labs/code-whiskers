import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '@code-whiskers/whiskers-service'

const CONTRACT: ReviewContract = {
  pr: 'acme/shop#41',
  head: '9f3013a',
  round: 2,
  verdict: 'needs_changes',
  blockers: [],
  suggestions: [],
  fixed_since_last_round: ['wf_19ab00'],
}
const asked: unknown[][] = []
let isStanding = true

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  getPullRequestContract: async (owner: string, repo: string, prNumber: number, sha?: string) => {
    asked.push([owner, repo, prNumber, sha])
    return prNumber === 41 ? CONTRACT : undefined
  },
  hasStandingVerdict: async (pull: PrRef, sha: string) => {
    asked.push([pull, sha])
    return isStanding
  },
}))

const { reviewRoutes } = await import('../src/routes/reviews')

const get = (path: string) => reviewRoutes.handle(new Request(`http://whiskers.test${path}`))

beforeEach(() => {
  asked.length = 0
  isStanding = true
})

describe('GET /v1/reviews/pr/:owner/:repo/:number', () => {
  test('the latest completed review as the loop contract', async () => {
    const response = await get('/v1/reviews/pr/acme/shop/41')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ...CONTRACT, is_replaced: false })
    expect(asked).toEqual([
      ['acme', 'shop', 41, undefined],
      [{ owner: 'acme', repo: 'shop', prNumber: 41 }, CONTRACT.head],
    ])
  })

  test('says so when that commit was to be reviewed again, so nobody merges on it', async () => {
    isStanding = false
    const response = await get('/v1/reviews/pr/acme/shop/41')
    expect(await response.json()).toEqual({ ...CONTRACT, is_replaced: true })
  })

  test('sha asks for the review of one commit, and has to be one', async () => {
    expect((await get('/v1/reviews/pr/acme/shop/41?sha=9f3013a')).status).toBe(200)
    expect(asked).toContainEqual(['acme', 'shop', 41, '9f3013a'])
    expect((await get('/v1/reviews/pr/acme/shop/41?sha=main')).status).toBe(422)
  })

  test('a PR with no completed review is a 404', async () => {
    expect((await get('/v1/reviews/pr/acme/shop/7')).status).toBe(404)
  })

  test('a number that is not one is refused', async () => {
    expect((await get('/v1/reviews/pr/acme/shop/abc')).status).toBe(422)
  })
})
