import { describe, expect, test } from 'bun:test'
import {
  whiskersPullRequestReviewsQuery,
  whiskersPullRequestReviewsSchema,
  whiskersReviewListSchema,
  whiskersReviewsQuery,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { PullRequestsPage, ReviewPage } from '.'

const push = (patch: Record<string, unknown> = {}) => ({
  id: 'r1',
  owner: 'acme',
  repo: 'checkout',
  prNumber: 12,
  headSha: 'abcdef0123',
  status: 'completed',
  verdict: 'request_changes',
  summary: 'Counts the cart in cents.',
  model: null,
  diffScope: 'full',
  createdAt: '2026-12-23T12:00:00Z',
  completedAt: '2026-12-23T12:03:00Z',
  ...patch,
})

const BLOCKER = {
  id: 'f1',
  reviewId: 'r1',
  file: 'src/cart.ts',
  line: 8,
  severity: 'high',
  category: 'bug',
  title: 'The first item of every cart is free',
  body: 'The loop starts at one.',
  suggestion: null,
  createdAt: '2026-12-23T12:03:00Z',
}

const reviewPage = (patch: Record<string, unknown>, findings: object[] = []) =>
  renderPage(<ReviewPage reviewId="r1" />, {
    seed: (queryClient) =>
      queryClient.setQueryData(
        whiskersPullRequestReviewsQuery('r1').queryKey,
        whiskersPullRequestReviewsSchema.parse({ pushes: [push(patch)], findings, total: 1 }),
      ),
  })

const partial = (names: string) =>
  `Partial review — 1 of 4 sections could not be reviewed.\nNot read in full: ${names}.\nCounts cents.`

describe('what the review pages say Whiskers does', () => {
  test('a fix is a suggestion somebody commits, never a push', async () => {
    const html = await reviewPage({}, [BLOCKER])
    expect(html).toContain('for a suggestion you can commit')
    expect(html).not.toMatch(/push(es)? it/)
  })

  test('a file too long to read is left to a person, one the model did not answer for is not', async () => {
    const tooLong = await reviewPage({ summary: partial('src/big.ts (too long)') })
    expect(tooLong).toContain('a person has to read what is missing')
    const unanswered = partial('src/big.ts (too long), src/api.ts (no answer from the model)')
    expect(await reviewPage({ summary: unanswered })).toContain('the next push reads it all again')
  })

  test('a refused key was never tried again, so the page does not say it was', async () => {
    const failed = { status: 'failed', verdict: null, summary: 'the provider refused the key' }
    const html = await reviewPage(failed)
    expect(html).toContain('the provider refused the key')
    expect(html).not.toContain('retries')
  })

  test('a pull request that still waits for its first review is not one of the reviewed', async () => {
    const waiting = { id: 'r2', prNumber: 13, status: 'pending', verdict: null, completedAt: null }
    const html = await renderPage(<PullRequestsPage search={{}} />, {
      seed: (queryClient) =>
        queryClient.setQueryData(
          whiskersReviewsQuery().queryKey,
          whiskersReviewListSchema.parse([push(), push(waiting)]),
        ),
    })
    expect(html.replace(/<[^>]+>/g, '')).toContain('1 reviewed')
    expect(html).not.toContain('never merges')
  })
})
