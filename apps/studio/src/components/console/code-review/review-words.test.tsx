import { describe, expect, test } from 'bun:test'
import { whiskersPullRequestsQuery } from '@/integrations/whiskers'
import { proseOf, renderPage } from '@/shared/render-page'
import { PullRequestsPage, ReviewPage } from '.'
import { finding, pull, review, seedPullRequest } from './shared/review-fixtures'

const readPage = async (extra: Parameters<typeof review>[2], findings = [finding('r1', 'A bug')]) =>
  proseOf(
    await renderPage(<ReviewPage reviewId="r1" />, {
      seed: seedPullRequest({ pushes: [review('r1', 1, extra)], findings }),
    }),
  )

const partial = (names: string) =>
  `Partial review — 1 of 4 sections could not be reviewed.\nNot read in full: ${names}.\nCounts cents.`

describe('what the review pages say Whiskers does', () => {
  test('a fix is a suggestion somebody commits, never a push', async () => {
    const words = await readPage({})
    expect(words).toContain('for a suggestion you can commit')
    expect(words).not.toMatch(/push(es)? (it|a fix)/)
  })

  test('a file too long to read is left to a person, one the model did not answer for is not', async () => {
    const tooLong = await readPage({ summary: partial('src/big.ts (too long)') }, [])
    expect(tooLong).toContain('a person reads it before this merges')
    expect(tooLong).not.toContain('next push')
    const unanswered = partial('src/api.ts (no answer from the model)')
    expect(await readPage({ summary: unanswered }, [])).toContain('the next review tries it again')
  })

  test('a refused key was never tried again, so the page does not say it was', async () => {
    const words = await readPage({ status: 'failed', summary: 'the provider refused the key' }, [])
    expect(words).toContain('The provider refused the key.')
    expect(words).not.toMatch(/retr(y|ies)/)
  })

  test('the list says what each waits for, not what Whiskers would never do', async () => {
    const html = await renderPage(<PullRequestsPage search={{}} />, {
      seed: (queryClient) =>
        queryClient.setQueryData(whiskersPullRequestsQuery({ state: 'open' }).queryKey, {
          pages: [
            {
              pullRequests: [pull({ band: 'unread' })],
              nextCursor: null,
              total: 1,
              counts: { open: 1, merged: 0, closed: 0 },
              bands: { needs_you: 0, in_loop: 0, ready: 0, unread: 1 },
            },
          ],
          pageParams: [null],
        }),
    })
    expect(proseOf(html)).toContain('Not reviewed')
    expect(html).not.toContain('never merges')
  })
})
