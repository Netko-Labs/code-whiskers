import { describe, expect, test } from 'bun:test'
import { proseOf, renderPage } from '@/shared/render-page'
import {
  FIRST,
  finding,
  openedOn,
  type PullRequestSeed,
  partial,
  RACE,
  review,
  SECOND,
  seedPullRequest,
  withRepository,
} from '../shared/review-fixtures'
import { ReviewPage } from '.'

async function open(seed: PullRequestSeed = {}) {
  const html = await renderPage(<ReviewPage reviewId={openedOn(seed)} />, {
    seed: seedPullRequest(seed),
  })
  return { html, words: proseOf(html) }
}

describe('a push that was not read', () => {
  const next = (extra: Parameters<typeof review>[2]) => ({
    pushes: [review('ddddddd', 4, { verdict: null, loopVerdict: null, ...extra }), SECOND, FIRST],
  })

  test('is said to be on its way, over the findings of the last one', async () => {
    const { words } = await open(next({ status: 'running', completedAt: null }))
    expect(words).toContain('Reading ddddddd.')
    expect(words).toContain('As of round 2, bbbbbbb, the last review that finished.')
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

  test('was passed over before any was read: that says nothing of the pushes after it', async () => {
    const summary = 'A newer push arrived before this one was reviewed.'
    const first = review('aaaaaaa', 1, { status: 'superseded', summary, loopVerdict: null })
    const wordsOn = async (state: 'open' | 'merged') =>
      (await open({ at: first.id, pushes: [SECOND, first], pullRequest: { state } })).words
    for (const state of ['open', 'merged'] as const) {
      expect(await wordsOn(state)).toContain('Findings No push had been read to the end by then.')
    }
  })

  test('never passes for a clean one, when nothing holds the push before it', async () => {
    const note = 'As of round 1, aaaaaaa, the last review that finished.'
    const clean = review('aaaaaaa', 1, { loopVerdict: 'mergeable', verdict: 'approve', round: 1 })
    const failed = review('bbbbbbb', 2, { status: 'failed', verdict: null, loopVerdict: null })
    const after = (pushes: PullRequestSeed['pushes'], extra: PullRequestSeed = {}) =>
      open({ pushes, findings: [], ...extra })

    const none = await after([failed, clean])
    expect(none.words).toContain(`Findings ${note} No finding is open.`)
    const again = await after([{ ...failed, headSha: clean.headSha }, clean])
    expect(again.words).toContain('The review of aaaaaaa failed.')
    expect(again.words).toContain(`Findings ${note} No finding is open.`)
    const alone = await after([clean], { pullRequest: { headSha: 'ddddddd000000' } })
    expect(alone.words).toContain('Nobody has read ddddddd, the newest push.')
    expect(alone.words).toContain(`Findings ${note} No finding is open.`)

    const slow = finding('aaaaaaa', 'Slow', { severity: 'low' })
    const { words } = await after([failed, clean], { findings: [slow] })
    expect(words).toMatch(new RegExp(`Suggestions .*${note}.* Slow`))
    expect(words.split(note)).toHaveLength(2)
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
  test('come first when a person has to read them, and are said once', async () => {
    const summary = partial('src/tax/tables.ts (too long)')
    const stopped = review('eeeeeee', 3, { loopVerdict: 'needs_human', round: 3, summary })
    const { html, words } = await open({ pushes: [stopped], findings: [] })
    expect(words).toContain('could not read one file. A person reads it and decides from here.')
    expect(words).toContain(
      'Once somebody has read it, list it as not reviewed under Repositories and run the review again.',
    )
    expect(html).toContain('/console/repositories?q=web')
    expect(words.split('Nobody read this file')).toHaveLength(2)
    expect(words.split(/a person reads/i)).toHaveLength(2)
    expect(words.indexOf('Nobody read this file')).toBeLessThan(words.indexOf('Rounds'))
  })

  test('lead to GitHub, but for those that GitHub itself does not list', async () => {
    const unreadFiles = ['files past the first 3,000', 'src/tax/tables.ts']
    const summary = partial(unreadFiles.map((file) => `${file} (too long)`).join(', '))
    const stopped = review('eeeeeee', 3, { loopVerdict: 'needs_human', summary, unreadFiles })
    const { html, words } = await open({ pushes: [stopped], findings: [] })
    expect(words).toContain('files past the first 3,000')
    expect([...html.matchAll(/\/blob\/[^/]+\/([^"#]+)/g)].map(([, file]) => file)).toEqual([
      'src/tax/tables.ts',
    ])
  })

  test('are read next time when it was the model that did not answer', async () => {
    const summary = partial('src/api.ts (no answer from the model)')
    const { words } = await open({
      pushes: [review('eeeeeee', 3, { loopVerdict: 'needs_changes', summary })],
      findings: [],
    })
    expect(words).toContain('1 file not read yet')
    expect(words.split(/the next review tries/i)).toHaveLength(2)
    expect(words).not.toContain('a person reads')
    expect(words.indexOf('1 file not read yet')).toBeLessThan(words.indexOf('Findings'))
    expect(words).toContain('No finding is open in what Whiskers read.')
  })

  test('stand beside the findings while there is something to fix', async () => {
    const summary = partial('src/tax/tables.ts (too long)')
    const { words } = await open({
      pushes: [review('eeeeeee', 3, { round: 3, summary })],
      findings: [finding('eeeeeee', 'The retry charges twice', RACE)],
    })
    expect(words).toContain('One finding left, and one file not read;')
    expect(words).toContain('a person reads it before this merges')
    expect(words.indexOf('To fix')).toBeLessThan(words.indexOf('Nobody read this file'))
  })

  test('are those of the push on screen, and an older one asks nothing of anybody', async () => {
    const left = (id: string, minute: number, summary: string) =>
      review(id, minute, { loopVerdict: 'needs_human', round: minute, summary })
    const pushes = [
      left('eeeeeee', 3, partial('src/tax/tables.ts (too long)')),
      left('ddddddd', 2, partial('src/pay.csv (too long), src/api.ts (no answer from the model)')),
      review('ccccccc', 1, { loopVerdict: 'mergeable', verdict: 'approve', round: 1 }),
    ]
    const clean = await open({ at: 'ccccccc', pushes, findings: [] })
    expect(clean.words).toContain('could not read one file. A person reads it and decides')
    expect(clean.words).not.toContain('Nobody read this file')

    const { html, words } = await open({ at: 'ddddddd', pushes, findings: [] })
    expect(words).toContain('Nobody read this file Too long for any review.')
    expect(words).toContain('1 file not read The model did not answer.')
    expect(words.indexOf('Findings')).toBeLessThan(words.indexOf('Nobody read this file'))
    expect(words).not.toContain('Once somebody has read')
    for (const file of ['src/pay.csv', 'src/api.ts'])
      expect(html).toContain(`/blob/ddddddd000000/${file}`)
    expect(html).not.toContain('src/tax/tables.ts')
  })
})
