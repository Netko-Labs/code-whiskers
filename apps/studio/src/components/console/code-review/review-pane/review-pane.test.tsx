import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { finding, review, seedPullRequest } from '../shared/review-fixtures'
import { ReviewPane } from '.'

const { queryKey } = whiskersPullRequestReviewsQuery('r1')

const read = async (seed: (queryClient: QueryClient) => void) => {
  const html = await renderPage(<ReviewPane reviewId="r1" />, { seed })
  return { html, words: proseOf(html) }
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
  test('says where it stands and what is open, under the names its page has for them', async () => {
    const { html, words } = await read(withFindings(3))
    expect(words).toContain('Round 2 of 5. One critical finding left')
    expect(words).toContain('To fix 1 finding Finding 2')
    expect(words).toContain('Suggestions 2 findings, none of them holds the merge Finding 0')
    expect(html).not.toContain('<h1')
  })

  test('shows the first few of many, and how many more there are', async () => {
    const { words } = await read(withFindings(20))
    expect(words).toContain('Suggestions 19 findings')
    expect(words).toContain('Show 13 more')
  })

  test('one without open findings is only its standing', async () => {
    const { words } = await read(withFindings(0))
    expect(words).not.toContain('To fix')
    expect(words).not.toContain('Suggestions')
  })

  test('has the button for what its sentence asks, and no second ring of the same state', async () => {
    const failed = review('r1', 1, { status: 'failed', summary: 'The model did not answer.' })
    const { html, words } = await read(
      seedPullRequest({ at: 'r1', pushes: [failed], findings: [] }),
    )
    expect(words).toContain('Run it again, or push. Run again')
    expect(html).not.toContain('aria-label="Review failed"')
    expect((await read(withFindings(1))).words).not.toContain('Run again')
  })

  test('says which push its suggestions are of, once a newer one was not read', async () => {
    const clean = review('aaaaaaa', 1, { loopVerdict: 'mergeable', round: 1 })
    const failed = review('bbbbbbb', 2, { status: 'failed', verdict: null, loopVerdict: null })
    const slow = finding('aaaaaaa', 'Slow', { severity: 'low' })
    const seed = { at: 'r1', pushes: [failed, clean], findings: [slow] }
    const { words } = await read(seedPullRequest(seed))
    expect(words).toMatch(
      /Suggestions .*As of round 1, aaaaaaa, the last review that finished\. .*Slow/,
    )
  })

  test('names the file a person has to read, before what holds nothing up', async () => {
    const unread = review('r1', 1, {
      loopVerdict: 'needs_human',
      summary: 'Partial review — 3 of 4 sections\nNot read in full: src/prices.ts (too long)',
      unreadFiles: ['src/prices.ts'],
    })
    const { words } = await read(
      seedPullRequest({
        at: 'r1',
        pushes: [unread],
        findings: [finding('r1', 'Slow', { severity: 'low' })],
      }),
    )
    expect(words).toMatch(/A person reads it .* Nobody read this file .*prices\.ts .*Suggestions/)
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
