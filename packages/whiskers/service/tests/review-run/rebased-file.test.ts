import { beforeEach, describe, expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract, getReviewRound } from '../../src/queries'
import { MAX_CHUNK_CHARS } from '../../src/review/chunk/constants'
import { MAX_ROUNDS } from '../../src/review/loop'
import { LOOP_HEADLINE } from '../../src/review/render'
import { list } from '../support/pull-list'
import {
  addition,
  allDone,
  allReviews,
  change,
  checkOf,
  EVERY_ATTEMPT,
  type FakePull,
  filesShown,
  found,
  github,
  last,
  model,
  modelAsked,
  movedDown,
  openNow,
  pushed,
  readinessOf,
  readWith,
  rebased,
  retargeted,
  said,
  sha,
  statuses,
  suggested,
  useFakeWorld,
} from './support'

const ONE = 'src/one.ts'
const TWO = 'src/two.ts'
const MOVED = 'src/shop/one.ts'

/** The same change to two files, at these lines of what the base branch has of them by now. */
const both = (one: number, two: number, above?: string) =>
  `${addition('one', one, above)}${addition('two', two, above)}`
/** Too much for both of them to go into one question. */
const LONG = 'x'.repeat(MAX_CHUNK_CHARS * 0.6)

useFakeWorld()

describe('a change that was read, once the base branch has changed one of its files as well', () => {
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: both(10, 10) }, suggested('one', 10), suggested('two', 10))
    model.findings = []
  })

  test('has that file read again and no other, and is approved in the same round', async () => {
    await rebased(pull, 'b', both(14, 10))
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect(model.prompts.at(-1)).toContain('This change was read at aaaaaaa and is the same here.')
    expect(model.prompts.at(-1)).not.toContain('Raise only what is new in this diff.')
    const review = await last()
    expect(review).toMatchObject({ round: 1, verdict: 'approve', loopVerdict: 'mergeable' })
    expect(review).toMatchObject({ diffScope: 'delta', deltaFrom: sha('a') })
    expect(review?.model).not.toBeNull()
    expect(review?.summary).toBe(
      'The same change as in aaaaaaa, with 1 file read again that the base branch changed as well: `src/one.ts`. For the rest that review still stands.',
    )
    expect(checkOf(sha('b'))).toMatchObject({
      conclusion: 'success',
      output: {
        title: `${LOOP_HEADLINE.mergeable} — round 1 · 1 low · the same change as in aaaaaaa, with 1 file read again`,
      },
    })
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
    // Of the file it has read again, what the reviewer does not raise any more is gone.
    expect(await openNow()).toEqual([`low ${TWO}:10`])
    // Nobody waited long for this verdict: the first check that is green need not be the last.
    expect(await readinessOf(pull)).toMatchObject({
      isReady: false,
      ci: 'pending',
      restsOn: review?.summary,
    })
    expect(github.comments.at(-1)?.body).toContain(`\n\n${review?.summary}\n`)
  })

  test('has it read then also when a merge had brought the other version before, and once', async () => {
    change(pull, { diff: both(14, 10) })
    await pushed(pull, sha('b'))
    await allDone()
    expect((await last())?.summary).toStartWith('Nothing reviewable of this pull request changed')
    await rebased(pull, 'c')
    await allDone()
    await rebased(pull, 'd')
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect((await last())?.summary).toStartWith('The same change as in ccccccc, so it was not read')
  })

  test('has it read then also when that merge had moved it to another place', async () => {
    const push = movedDown(ONE, MOVED)
    change(pull, { diff: both(14, 10).replaceAll(ONE, MOVED), push })
    await pushed(pull, sha('b'))
    await allDone()
    expect((await openNow()).sort()).toEqual([`low ${MOVED}:14`, `low ${TWO}:10`])
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [MOVED]])
  })

  test('is blocked by what the reviewer finds there now, and its round with it', async () => {
    model.findings = [found('one', 14, { title: 'The rate is a string by now' })]
    await rebased(pull, 'b', both(14, 10))
    await allDone()
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'failure' })
    expect(said(pull)).toEqual(['DISMISSED a', 'CHANGES_REQUESTED b'])
    expect((await openNow()).sort()).toEqual([`high ${ONE}:14`, `low ${TWO}:10`])
    const round = { round: 1, verdict: 'needs_changes' }
    expect(await getPullRequestContract('acme', 'shop', 1)).toMatchObject({
      ...round,
      blockers: [{ since_round: 1, line: 14 }],
      suggestions: [{ since_round: 1, line: 10 }],
    })
    expect((await list()).pullRequests).toMatchObject([
      { band: 'in_loop', rounds: [round], raised: 1, open: { high: 1, low: 1 } },
    ])
    expect(github.comments.at(-1)?.body).toContain('Merge brief — Needs changes')
    expect(await getReviewRound('acme', 'shop', 1)).toBe(2)
  })

  test('in the last round goes to a person, who is not told that the author left it', async () => {
    await db.update(reviewTable).set({ round: MAX_ROUNDS })
    model.findings = [found('one', 14)]
    await rebased(pull, 'b', both(14, 10))
    await allDone()
    expect(await last()).toMatchObject({ round: MAX_ROUNDS, loopVerdict: 'needs_human' })
    expect(github.comments.at(-1)?.body).toContain(
      'Handed over because all 5 rounds are used up and not every blocker is cleared.',
    )
  })

  test('has it read where an equal block took the place of its own, on the same line', async () => {
    const swapped = both(10, 10).replace('10aaaaa..10bbbbb', '7aaaaaa..7bbbbbb')
    await rebased(pull, 'b', swapped)
    await allDone()
    expect(filesShown().at(-1)).toEqual([ONE])
  })

  test('is not approved while no model answers, and what comes next reads the file', async () => {
    model.failures = EVERY_ATTEMPT
    await rebased(pull, 'b', both(14, 10))
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:failed'])
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'action_required' })
    expect(said(pull)).toEqual(['DISMISSED a'])

    await rebased(pull, 'c')
    await allDone()
    expect(filesShown().at(-1)).toEqual([ONE])
    expect((await last())?.summary).toStartWith('The same change as in aaaaaaa, with 1 file read')
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED c'])
  })

  test('is left for the next rebase when that comes while the file is read', async () => {
    model.hold()
    await rebased(pull, 'b', both(14, 10))
    await modelAsked(2)
    await rebased(pull, 'c', both(18, 10))
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:superseded', 'c:completed'])
    expect(filesShown()).toEqual([[ONE, TWO], [ONE], [ONE]])
    expect((await last())?.summary).toStartWith('The same change as in aaaaaaa, with 1 file read')
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED c'])
  })

  test('has each file read once, however often it is rebased, and stays in its round', async () => {
    await rebased(pull, 'b', both(14, 10))
    await allDone()
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect(await last()).toMatchObject({ model: null, deltaFrom: sha('b') })
    expect((await last())?.summary).toStartWith('The same change as in bbbbbbb, so it was not read')

    await rebased(pull, 'd', both(14, 18))
    await allDone()
    expect(filesShown().at(-1)).toEqual([TWO])
    expect((await allReviews()).map(({ round }) => round)).toEqual([1, 1, 1, 1])
    expect(said(pull)).toEqual(['DISMISSED a', 'DISMISSED b', 'DISMISSED c', 'APPROVED d'])
  })

  test('has it read as well when that is another base branch', async () => {
    change(pull, { diff: both(14, 10).replace('14bbbbb', '10bbbbb') })
    await retargeted(pull)
    await allDone()
    expect(filesShown().at(-1)).toEqual([ONE])
    expect(await last()).toMatchObject({ baseRef: 'release', verdict: 'approve', round: 1 })
    expect((await last())?.summary).toStartWith(
      'The same change as on the old base branch, with 1 file read again',
    )
    expect(checkOf(sha('a'))?.output?.title).toEndWith(
      'the same change as on the old base branch, with 1 file read again',
    )
  })
})

describe('a file that could not be read again', () => {
  test('holds the approval, and is no gap for what comes next', async () => {
    const pull = await readWith(
      { diff: both(10, 10, LONG) },
      suggested('one', 10),
      suggested('two', 10),
    )
    model.findings = []
    model.failures = 1
    await rebased(pull, 'b', both(14, 18, LONG))
    await allDone()
    const partial = await last()
    const [unread = ''] = partial?.unreadFiles ?? []
    const [read = ''] = [ONE, TWO].filter((file) => file !== unread)
    expect(partial).toMatchObject({ verdict: 'comment', loopVerdict: 'needs_changes', round: 1 })
    expect(partial?.unreadFiles).toHaveLength(1)
    expect(partial?.summary).toEndWith(
      `with 1 file read again that the base branch changed as well: \`${read}\`. For the rest that review still stands.`,
    )
    expect(said(pull)).toEqual(['DISMISSED a', 'COMMENTED b'])
    // Nobody has looked at it since, so what was suggested there stays, where its line is now.
    expect(await openNow()).toEqual([`low ${unread}:${unread === ONE ? 14 : 18}`])

    github.isRewritten = false
    await pushed(pull, sha('c'))
    await allDone()
    expect(filesShown().slice(-2).flat().sort()).toEqual([ONE, TWO])
    expect(await last()).toMatchObject({ diffScope: 'full', verdict: 'approve' })
  })

  test('to its end has each suggestion once, whichever half of it was', async () => {
    const hunk = (at: number) => addition('one', at, LONG).replace(/^[^@]*/, '')
    const halves = (at: number) => `${addition('one', at, LONG)}${hunk(at + 90)}`
    const second = { ...suggested('one', 100), title: 'No unit is named' }
    const pull = await readWith({ diff: halves(10) }, suggested('one', 10), second)
    expect((await openNow()).sort()).toEqual([`low ${ONE}:10`, `low ${ONE}:100`])
    model.findings = [suggested('one', 14), { ...second, line: 104 }]
    model.failures = 1
    await rebased(pull, 'b', halves(14))
    await allDone()
    expect(await last()).toMatchObject({ verdict: 'comment', unreadFiles: [ONE] })
    expect((await last())?.summary).toEndWith(
      'The same change as in aaaaaaa. For the rest that review still stands.',
    )
    expect((await openNow()).sort()).toEqual([`low ${ONE}:104`, `low ${ONE}:14`])
  })

  test('for being too long by now has a person look, and is not taken for read later', async () => {
    const line = 'export const total = 0.1 + 0.2'
    const fits = MAX_CHUNK_CHARS - addition('one', 10).length
    const long = (at: number) =>
      addition('one', at).replace(line, `${line} // ${'x'.repeat(fits - 4)}`)
    const pull = await readWith({ diff: long(10) })
    expect(await last()).toMatchObject({ verdict: 'approve' })
    await rebased(pull, 'b', long(1000))
    await allDone()
    expect(await last()).toMatchObject({ loopVerdict: 'needs_human', unreadFiles: [ONE] })
    expect(said(pull)).toEqual(['DISMISSED a', 'COMMENTED b'])
    await rebased(pull, 'c')
    await allDone()
    expect(await last()).toMatchObject({ loopVerdict: 'needs_human', unreadFiles: [ONE] })
  })
})
