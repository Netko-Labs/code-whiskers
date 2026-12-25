import { describe, expect, test } from 'bun:test'
import { triageQuery, triageRecordListSchema } from '@/integrations/studio-api'
import { whiskersMergeBriefQuery, whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import {
  FIRST,
  FOUND,
  finding,
  openedOn,
  type PullRequestSeed,
  RACE,
  review,
  SECOND,
  seedPullRequest,
  withRepository,
} from '../shared/review-fixtures'
import { ReviewPage } from '.'

const TARGET = { owner: 'Acme', repo: 'web', prNumber: 7 }

async function open(seed: PullRequestSeed = {}) {
  const html = await renderPage(<ReviewPage reviewId={openedOn(seed)} />, {
    seed: seedPullRequest(seed),
  })
  return { html, words: proseOf(html) }
}

describe('a pull request with something left to fix', () => {
  test('says where the loop stands, then what is left with all it takes to settle it', async () => {
    const { html, words } = await open()
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toContain('1 of 2 findings settled')
    expect(words).toContain(
      'Round 2 of 5. One finding left; Whiskers reads the next push on its own.',
    )
    expect(words).toContain('Done when one attempt holds a lock')
    expect(words).toContain('high · bug · since round 1')
    expect(words).toContain('Two retries can both charge the card.')
    expect(html).toContain(RACE.threadUrl)
    expect(html).toContain('/Acme/web/blob/bbbbbbb000000/src/pay/retry.ts#L42')
    expect(html).toContain('aria-label="Copy: Suggestion"')
  })

  test('has its whole title, however long GitHub let it be', async () => {
    const title = 'Charge in the currency of the shopper '.repeat(6).trim()
    const { html } = await open({ pullRequest: { title } })
    expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`))
    expect(html.match(/<h1[^>]*>/)?.[0]).not.toMatch(/truncate|line-clamp/)
  })

  test('folds what is settled under it, and lists the rounds with what each did', async () => {
    const { words } = await open()
    expect(words.indexOf('To fix')).toBeLessThan(words.indexOf('Earlier findings'))
    expect(words).toContain('Fixed 1 finding')
    expect(words).toContain('Round 2 bbbbbbb')
    expect(words).toContain('1 fixed')
    expect(words).toContain('2 raised')
  })

  test('counts no rounds beside their own numbers, only the reviews that did not come along', async () => {
    const { words } = await open()
    expect(words).not.toMatch(/\d reviews/)
    const { words: cut } = await open({ total: 104 })
    expect(cut).toContain('102 older reviews not listed')
  })

  test('lists what holds the merge first, so the arrow keys start there; then the worst suggestion', async () => {
    const { html, words } = await open({
      findings: [
        ...FOUND,
        finding('bbbbbbb', 'A low one', { file: 'src/a.ts', severity: 'low' }),
        finding('bbbbbbb', 'A medium one', { file: 'src/a.ts', severity: 'medium' }),
        finding('bbbbbbb', 'Another medium one', { file: 'src/b.ts', severity: 'medium' }),
      ],
    })
    const [, first = '', second = ''] = html.split('data-slot="data-list"')
    expect(first).toContain('aria-label="To fix"')
    expect(first.match(/data-slot="data-row"/g)).toHaveLength(1)
    expect(second).toContain('aria-label="Suggestions"')
    expect(words).toMatch(/A medium one .* Another medium one .* A low one/)
  })

  test('holds all the worker keeps of a review: what it went by, left unread and took', async () => {
    const full = review('bbbbbbb', 2, {
      round: 2,
      model: 'luna-5',
      verifyModel: 'terra-5',
      startedAt: new Date(60_000),
      completedAt: new Date(312_000),
      turns: 14,
      costUsd: 0.27,
      memoryApplied: [{ kind: 'lesson', body: 'Money is counted in cents.' }],
      unreadFiles: ['src/legacy.ts'],
    })
    const { words } = await open({
      pushes: [full, FIRST],
      findings: [
        finding('aaaaaaa', 'The retry charges twice', RACE),
        finding('bbbbbbb', 'A second attempt takes the money again', { ...RACE, line: 77 }),
      ],
    })
    expect(words).toContain('luna-5 read part of the change in 4m and 14 turns, for $0.27.')
    expect(words).toContain('terra-5 checked what it found.')
    expect(words).toContain('Team notes it went by 1 note Money is counted in cents.')
    expect(words).toMatch(/Nobody read this file .* legacy\.ts/)
    expect(words).toContain(RACE.evidence)
    expect(words).toContain('since round 1')
    expect(words).not.toContain('Earlier findings')
  })

  test('says that a fix is a suggestion to commit, and whom to ask for one', async () => {
    const hint = 'fix on the inline comment for a suggestion you can commit.'
    expect((await open({ botHandle: 'acme-cat' })).words).toContain(`Reply @acme-cat ${hint}`)
    expect((await open()).words).toContain(`Reply @code-whiskers ${hint}`)
  })
})

describe('a pull request that is ready', () => {
  const done = review('ccccccc', 3, {
    round: 3,
    loopVerdict: 'mergeable',
    verdict: 'approve',
    fixedSinceLastRound: ['f-race'],
    summary: 'Charges a card once.',
  })
  const ready = { pushes: [done, SECOND, FIRST] }

  test('leads with what a person should look at before merging', async () => {
    const cut = {
      ...done,
      remarks: ['Team memory was not read: studio did not answer.'],
      memorySkipped: [{ kind: 'lesson', body: 'Money is counted in cents.' }],
    }
    const { html, words } = await open({
      pushes: [cut, SECOND, FIRST],
      brief: {
        hotspots: [{ file: 'src/pay/retry.ts', findings: 3 }],
      },
      more: withRepository({ isAgentMergeAllowed: true }),
    })
    expect(words).toContain('Ready to merge.')
    expect(words.indexOf('Before you merge')).toBeLessThan(words.indexOf('Earlier findings'))
    expect(words).toContain('Charges a card once.')
    expect(words).toContain('3 findings landed here')
    expect(words).toContain('Team memory was not read: studio did not answer.')
    expect(words).toContain('One team note did not fit')
    expect(words.split('Money is counted in cents.')).toHaveLength(2)
    expect(words).toContain('agents may merge in this repository')
    expect(html).toContain('Merge on GitHub')
    expect(words).not.toContain('Nothing stands out')
  })

  test('says so when nothing stands out, but only once the brief was read', async () => {
    expect((await open({ ...ready, brief: {} })).words).toContain('Nothing stands out')
    const failed = await open({
      ...ready,
      more: (queryClient) =>
        failRead(queryClient, whiskersMergeBriefQuery(TARGET).queryKey, new Error('no answer')),
    })
    expect(failed.words).toContain('What to look at did not load.')
    expect(failed.words).not.toContain('Nothing stands out')
    const stale = await open({
      ...ready,
      brief: {},
      more: (queryClient) => failRead(queryClient, whiskersMergeBriefQuery(TARGET).queryKey),
    })
    expect(stale.words).toContain('Nothing stands out')
    expect(stale.words).not.toContain('did not load')
  })

  test('is not offered for merging while it is a draft', async () => {
    const { html, words } = await open({ ...ready, pullRequest: { isDraft: true } })
    expect(words).toContain('Nothing left to fix. It is still a draft.')
    expect(html).not.toContain('Merge on GitHub')
  })
})

describe('a pull request that is over', () => {
  test('was merged with something open: that is told, and nothing is asked for', async () => {
    const { html, words } = await open({ pullRequest: { state: 'merged' } })
    expect(words).toContain('Merged with one finding left to fix.')
    expect(words).toContain('Left open 1 finding')
    expect(words).not.toContain('To fix')
    expect(words).not.toContain('for a suggestion you can commit')
    expect(words).not.toContain('Run again')
    const rounds = html.slice(html.indexOf('>Rounds<'))
    expect(rounds).not.toMatch(/text-severity-/)
  })
})

describe('an older push', () => {
  test('shows what was open after it as history, under where things stand now', async () => {
    const { words } = await open({ at: 'aaaaaaa' })
    expect(words).toContain('Round 2 of 5. One finding left')
    expect(words).toContain('An older push, aaaaaaa')
    expect(words).toContain('Newest push bbbbbbb')
    expect(words).toContain('Open after this push 2 findings')
    expect(words).not.toContain('To fix')
    expect(words).not.toContain('for a suggestion you can commit')
  })
})

describe('a finding somebody dismissed', () => {
  test('is answered at once, before the worker weighs the round again', async () => {
    const { words, html } = await open({
      more: (queryClient) =>
        queryClient.setQueryData(
          triageQuery().queryKey,
          triageRecordListSchema.parse([
            {
              scope: 'acme/web',
              itemKind: 'finding',
              itemRef: `${RACE.file}:The retry charges twice`,
              status: 'dismissed',
              assigneeUserId: null,
              snoozedUntil: null,
              note: null,
              updatedAt: '2026-12-23T12:00:00Z',
            },
          ]),
        ),
    })
    expect(html).toContain('2 of 2 findings settled')
    expect(words).toContain('Answered 1 finding')
    expect(words).not.toContain('To fix')
  })

  test('is never shown as open for as long as it takes to hear that', async () => {
    const { words } = await open({
      more: (queryClient) => queryClient.removeQueries(triageQuery()),
    })
    expect(words).not.toContain('One finding left')
    expect(words).not.toContain('The retry charges twice')
  })

  test('may stand among the open ones when that did not load, and the page says so', async () => {
    const { words } = await open({
      more: (queryClient) => {
        queryClient.removeQueries(triageQuery())
        failRead(queryClient, triageQuery().queryKey)
      },
    })
    expect(words).toContain('the last refresh did not go through')
    expect(words).toContain('The retry charges twice')
  })
})

describe('what can go wrong around it', () => {
  test('a refresh that failed keeps the page and says how old it is', async () => {
    const { words } = await open({
      more: (queryClient) =>
        failRead(queryClient, whiskersPullRequestReviewsQuery('bbbbbbb').queryKey),
    })
    expect(words).toContain('the last refresh did not go through')
    expect(words).toContain('The retry charges twice')
  })

  test('a review that failed over a key names it, and leads to where it is set', async () => {
    const summary = 'add OPENAI_API_KEY in the AI reviewer settings — reviews fail without it'
    const failed = review('ccccccc', 3, { status: 'failed', summary })
    const { html } = await open({ pushes: [failed, SECOND, FIRST] })
    expect(html).toContain('OPENAI_API_KEY</code>')
    expect(html).toContain('href="/console/settings/general#ai-reviewer"')
  })

  test('a worker that is one version older still gets a page', async () => {
    const old = (id: string, minute: number) =>
      review(id, minute, { loopVerdict: null, round: undefined })
    const { words } = await open({
      pullRequest: null,
      pushes: [old('bbbbbbb', 2), old('aaaaaaa', 1)],
      findings: FOUND.map(({ id, reviewId, file, line, severity, category, title, body }) =>
        finding(reviewId, title, { id, file, line, severity, category, body }),
      ),
    })
    expect(words).toContain('One finding left')
    expect(words).toContain('Round 2 bbbbbbb')
    expect(words).toContain('Fixed 1 finding')
  })

  // The worker takes one that was answered on GitHub off its round, so none here may have been one.
  test('no finding is one quiet sentence, which does not claim that none was raised', async () => {
    const clean = review('fffffff', 1, { loopVerdict: 'mergeable', verdict: 'approve' })
    const ready = await open({ pushes: [clean], findings: [], brief: {} })
    expect(ready.words).toContain('every reviewable file was read, and no finding holds the merge')
    expect(ready.words).not.toContain('No finding is open.')
    const merged = await open({
      pushes: [clean],
      findings: [],
      pullRequest: { state: 'merged' },
    })
    expect(merged.words).toContain('No finding is open.')
    for (const { words } of [ready, merged]) expect(words).not.toMatch(/raised|to raise/)
  })
})
