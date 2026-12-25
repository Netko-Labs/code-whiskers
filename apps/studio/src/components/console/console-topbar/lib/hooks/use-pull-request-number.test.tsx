import { expect, test } from 'bun:test'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { review } from '../../../code-review/shared/review-fixtures'
import { usePullRequestNumber } from './use-pull-request-number'

function LastCrumb({ pathname }: { pathname: string }) {
  return usePullRequestNumber(pathname) ?? 'unknown'
}

const read = (pathname: string) =>
  renderPage(<LastCrumb pathname={pathname} />, {
    seed: (queryClient) =>
      queryClient.setQueryData(whiskersPullRequestReviewsQuery('r1').queryKey, {
        pull: null,
        pushes: [review('r1', 1, { prNumber: 426 })],
        findings: [],
        total: 1,
      }),
  })

test('a review’s address is told by the number of its pull request, once that was read', async () => {
  expect(await read('/console/reviews/r1')).toContain('#426')
  expect(await read('/console/reviews/r2')).toContain('unknown')
  expect(await read('/console/pull-requests')).toContain('unknown')
})
