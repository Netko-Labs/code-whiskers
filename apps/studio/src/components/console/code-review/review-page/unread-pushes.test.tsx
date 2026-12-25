import { describe, expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import {
  FIRST,
  finding,
  openedOn,
  type PullRequestSeed,
  RACE,
  review,
  SECOND,
  seedPullRequest,
  withRepository,
  wordsOf,
} from '../shared/review-fixtures'
import { ReviewPage } from '.'

async function open(seed: PullRequestSeed = {}) {
  const html = await renderPage(<ReviewPage reviewId={openedOn(seed)} />, {
    seed: seedPullRequest(seed),
  })
  return { html, words: wordsOf(html) }
}

describe('a push that was not read', () => {
  const next = (extra: Parameters<typeof review>[2]) => ({
    pushes: [review('ddddddd', 4, { verdict: null, loopVerdict: null, ...extra }), SECOND, FIRST],
  })

  test('is said to be on its way, over the findings of the last one', async () => {
    const { words } = await open(next({ status: 'running', completedAt: null }))
    expect(words).toContain('Reading ddddddd.')
    expect(words).toContain('As of round 2, bbbbbbb, the last push that was read.')
    expect(words).toContain('The retry charges twice')
    expect(words).not.toContain('Run again')

    const waits = await open(next({ status: 'pending', completedAt: null }))
    expect(waits.words).toContain('ddddddd is waiting for its turn')
  })

  test('failed or was interrupted: why, and the way to have it read', async () => {
    const failed = await open(next({ status: 'failed', summary: 'the provider refused the key' }))
    expect(failed.words).toContain(
      'The review of ddddddd failed. The provider refused the key. Run it again, or push.',
    )
    expect(failed.words).toContain('Run again')

    const summary = 'Interrupted: the worker stopped 3 times on this push.'
    const stopped = await open(next({ status: 'failed', summary }))
    expect(stopped.words).toContain('The review of ddddddd was interrupted. The worker stopped')
  })

  test('was passed over: that nobody read it, and why', async () => {
    const summary = 'The pull request was closed before this push was reviewed.'
    const { words } = await open(next({ status: 'superseded', summary }))
    expect(words).toContain(`was not reviewed. ${summary}`)
  })

  test('says that reviews are off, and where to turn them on', async () => {
    const { html, words } = await open({
      ...next({ status: 'superseded', summary: null }),
      more: withRepository({ isWatched: false }),
    })
    expect(words).toContain('reviews are paused for this repository')
    expect(words).toContain('Turn on reviews')
    expect(html).toContain('/console/repositories?q=web')
  })
})

describe('files nobody read', () => {
  const partial = (names: string) =>
    `Partial review — 1 of 4 sections could not be reviewed.\nNot read in full: ${names}.\nCounts cents.`

  test('come first when a person has to read them, and are said once', async () => {
    const summary = partial('src/tax/tables.ts (too long)')
    const stopped = review('eeeeeee', 3, { loopVerdict: 'needs_human', round: 3, summary })
    const { words } = await open({ pushes: [stopped], findings: [] })
    expect(words).toContain('Whiskers could not read one file')
    expect(words.split('Nobody read this file')).toHaveLength(2)
    expect(words).toContain('a person reads it before this merges')
    expect(words.indexOf('Nobody read this file')).toBeLessThan(words.indexOf('Rounds'))
  })

  test('are read next time when it was the model that did not answer', async () => {
    const summary = partial('src/api.ts (no answer from the model)')
    const { words } = await open({
      pushes: [review('eeeeeee', 3, { loopVerdict: 'needs_changes', summary })],
      findings: [],
    })
    expect(words).toContain('1 file not read yet')
    expect(words).toContain('The next review tries again.')
    expect(words).not.toContain('a person reads')
    expect(words.indexOf('1 file not read yet')).toBeLessThan(words.indexOf('Findings'))
    expect(words).toContain('Whiskers found nothing to raise in what it read.')
  })

  test('stand beside the findings while there is something to fix', async () => {
    const summary = partial('src/tax/tables.ts (too long)')
    const { words } = await open({
      pushes: [review('eeeeeee', 3, { round: 3, summary })],
      findings: [finding('eeeeeee', 'The retry charges twice', RACE)],
    })
    expect(words).toContain('One finding left, and one file not read;')
    expect(words.indexOf('To fix')).toBeLessThan(words.indexOf('Nobody read this file'))
  })
})
