import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { finding, review, seedPullRequest, wordsOf } from '../shared/review-fixtures'
import { ReviewPane } from '.'

const { queryKey } = whiskersPullRequestReviewsQuery('r1')

const read = async (seed: (queryClient: QueryClient) => void) => {
  const html = await renderPage(<ReviewPane reviewId="r1" />, { seed })
  return { html, words: wordsOf(html) }
}

const withFindings = (count: number) =>
  seedPullRequest({
    at: 'r1',
    pushes: [review('r2', 2, { round: 2 }), review('r1', 1, { round: 1 })],
    findings: Array.from({ length: count }, (_, at) =>
      finding('r2', `Finding ${at}`, { severity: at === count - 1 ? 'critical' : 'low' }),
    ),
  })

describe('a pull request beside a list', () => {
  test('says where it stands and what is open, the worst first, and leads to its page', async () => {
    const { html, words } = await read(withFindings(3))
    expect(words).toContain('Round 2 of 5. One critical finding left')
    expect(words).toContain('Open findings 3 findings')
    expect(words.indexOf('Finding 2')).toBeLessThan(words.indexOf('Finding 0'))
    expect(html).toContain('href="/console/reviews/r2"')
    expect(html).not.toContain('<h1')
  })

  test('shows the first few of many, and how many more there are', async () => {
    const { words } = await read(withFindings(20))
    expect(words).toContain('Open findings 20 findings')
    expect(words).toContain('Show 14 more')
  })

  test('one without open findings is only its standing', async () => {
    expect((await read(withFindings(0))).words).not.toContain('Open findings')
  })

  test('did not load, or is gone: said as what it is', async () => {
    const failed = await read((queryClient) => failRead(queryClient, queryKey))
    expect(failed.words).toContain('The review did not load.')
    expect(failed.words).toContain('Try again')
    const gone = await read((queryClient) =>
      failRead(queryClient, queryKey, new ResponseError('Not found', 404)),
    )
    expect(gone.words).toContain('no reviews of this pull request any more')
    expect(gone.words).not.toContain('Try again')
  })
})
