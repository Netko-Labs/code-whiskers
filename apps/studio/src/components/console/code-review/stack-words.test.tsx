import { expect, test } from 'bun:test'
import {
  type WhiskersPullRequest,
  whiskersPullRequestListSchema,
  whiskersPullRequestsQuery,
} from '@/integrations/whiskers'
import { proseOf, renderPage } from '@/shared/render-page'
import { PullRequestsPage, ReviewPage } from '.'
import { pull, seedPullRequest } from './shared/review-fixtures'

const LAYER = {
  stackNumber: 119,
  stackPosition: 3,
  layerBelow: { number: 41, title: 'Count money in cents', reviewId: 'r-41' },
  layerAbove: { number: 45, title: 'Refund a part', reviewId: 'r-45' },
}

const pageOf = (pullRequest: Partial<WhiskersPullRequest>) =>
  renderPage(<ReviewPage reviewId="bbbbbbb" />, { seed: seedPullRequest({ pullRequest }) })

const listOf = (row: WhiskersPullRequest) =>
  renderPage(<PullRequestsPage search={{}} />, {
    seed: (queryClient) =>
      queryClient.setQueryData(whiskersPullRequestsQuery({ state: 'open' }).queryKey, {
        pages: [
          whiskersPullRequestListSchema.parse({
            pullRequests: [row],
            nextCursor: null,
            total: 1,
            counts: { open: 1, merged: 0, closed: 0 },
          }),
        ],
        pageParams: [null],
      }),
  })

test('the page of a layer says which one it is, and leads to the ones beside it', async () => {
  const html = await pageOf(LAYER)
  expect(proseOf(html)).toContain('feature → main Layer 3 of stack #119 #41 below #45 above')
  expect(html).toContain('href="/console/reviews/r-41"')
  expect(html).toContain('href="/console/reviews/r-45"')
  expect(proseOf(await pageOf({}))).not.toContain('stack')
})

test('so does its row in the list, which is one link as a whole', async () => {
  const html = await listOf(pull(LAYER))
  expect(proseOf(html)).toContain('· Layer 3 of stack #119 · feature')
  // Cut in the middle, the number would be the one of another stack. A narrow row cuts nothing.
  expect(html).toContain('<span class="@min-2xl/list:truncate">Layer 3 of stack #119</span>')
  expect(html).not.toContain('r-41')
  expect(proseOf(await listOf(pull()))).not.toContain('stack')
})
