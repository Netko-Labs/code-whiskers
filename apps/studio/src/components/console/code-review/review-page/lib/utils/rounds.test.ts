import { describe, expect, test } from 'bun:test'
import { review } from '../../../shared/review-fixtures'
import { olderReviewNotice, roundFacts, runSentence } from './rounds'

const SAME = 'The same change as in aaaaaaa, so it was not read again; that review still stands.'
const READ_AGAIN =
  'The same change as in aaaaaaa, with 1 file read again that the base branch changed as well: `src/pay.ts`. For the rest that review still stands.'
const BESIDE_A_PUSH =
  '1 file read again that the base branch changed as well: `src/pay.ts`.\nRounds once.'

describe('an older review on screen', () => {
  const newest = review('b2222222', 2)

  test('of an older push names the newest one', () => {
    expect(olderReviewNotice(review('a1111111', 1), newest)).toEqual({
      reading: 'An older push,',
      unread: ', which was not reviewed.',
      newest: 'Newest push',
      newestSha: 'b222222',
    })
  })

  test('of the same commit is an earlier review, not an older push', () => {
    const earlier = (status: 'superseded' | 'failed') =>
      review('a1111111', 1, { headSha: newest.headSha, status })
    expect(olderReviewNotice(earlier('superseded'), newest)).toEqual({
      reading: 'An earlier review of',
      unread: ' that never finished.',
      newest: 'Newest review',
      newestSha: null,
    })
    expect(olderReviewNotice(earlier('failed'), newest)?.unread).toBe(' that failed.')
  })

  test('is nothing to say of the newest', () => {
    expect(olderReviewNotice(newest, newest)).toBeNull()
  })
})

describe('the rounds', () => {
  test('say what they did, and nothing of what they did not', () => {
    const line = { review: review('a', 1), round: 1 }
    expect(roundFacts({ ...line, fixed: 2, withdrawn: 1, raised: 3 })).toBe(
      '2 fixed, 1 withdrawn, 3 raised',
    )
    expect(roundFacts({ ...line, fixed: 0, withdrawn: 0, raised: 0 })).toBe('')
  })

  test('say what they left unread, which holds a merge with nothing left to fix', () => {
    const partial = review('a', 1, { unreadFiles: ['src/a.ts', 'src/b.ts'] })
    const line = { review: partial, round: 1, fixed: 0, withdrawn: 0, raised: 0 }
    expect(roundFacts(line)).toBe('2 files not read')
  })

  test('say of a change read before that it is the same, or how much of it was read again', () => {
    const facts = (summary: string, raised = 0) =>
      roundFacts({ review: review('a', 1, { summary }), round: 1, fixed: 0, withdrawn: 0, raised })
    expect(facts(SAME)).toBe('same change')
    expect(facts(READ_AGAIN)).toBe('1 file read again')
    expect(facts(BESIDE_A_PUSH, 1)).toBe('1 file read again, 1 raised')
    expect(facts(READ_AGAIN.replace('1 file', '1,234 files'), 2)).toBe(
      '1,234 files read again, 2 raised',
    )
  })
})

describe('the run', () => {
  const run = (extra: Parameters<typeof review>[2]) => runSentence(review('a', 1, extra))
  const startedAt = new Date(60_000)

  test('names the model, the time and the cost, as far as anybody reported them', () => {
    expect(
      run({
        model: 'luna-5',
        startedAt,
        completedAt: new Date(startedAt.getTime() + 252_000),
        turns: 14,
        costUsd: 0.27,
      }),
    ).toBe('`luna-5` read the whole change in 4m and 14 turns, for $0.27.')
    expect(run({ model: 'luna-5', diffScope: 'delta' })).toBe(
      '`luna-5` read what the push changed.',
    )
    expect(run({ model: null })).toBeNull()
  })

  test('claims no more than was read of a change with files that nobody opens', () => {
    const listed = 'Not reviewed, as set under Repositories in CodeWhiskers: `src/rates.ts`.'
    const output = 'Taken for build output and not read: `build/release.ts`.'
    for (const remark of [listed, output]) {
      expect(run({ model: 'luna-5', remarks: [remark] })).toBe('`luna-5` read part of the change.')
    }
    const told = 'Left out of what the reviewer was told: 2 older comments.'
    expect(run({ model: 'luna-5', remarks: [told] })).toBe('`luna-5` read the whole change.')
    for (const summary of [
      'Nothing was read — all there was to review here is on this repository’s list of what is not reviewed.',
      'Nothing reviewable changed — the diff is empty or only touches skipped files (lockfiles, build output, generated or vendored code, binaries).',
    ]) {
      expect(run({ model: 'luna-5', summary, remarks: [listed] })).toBeNull()
    }
  })

  test('of a push with nothing to read is what it took to check the open findings, if anything', () => {
    const summary =
      'Nothing reviewable of this pull request changed since aaaaaaa; the last review still stands.'
    const silent = { model: 'luna-5', diffScope: 'delta', summary } as const
    expect(run(silent)).toBeNull()
    expect(run({ ...silent, inputTokens: 900, costUsd: 0.02 })).toBe(
      '`luna-5` checked the open findings again, for $0.02.',
    )
  })

  test('that left files out read a part, not the whole', () => {
    const unreadFiles = ['src/rates.ts']
    expect(run({ model: 'luna-5', unreadFiles })).toBe('`luna-5` read part of the change.')
    expect(run({ model: 'luna-5', diffScope: 'delta', unreadFiles })).toBe(
      '`luna-5` read part of what the push changed.',
    )
    const summary = 'Partial review — 1 of 4 sections could not be reviewed.'
    expect(run({ model: 'luna-5', summary })).toBe('`luna-5` read part of the change.')
  })

  test('says how much of a rebased change the model had to look at', () => {
    const rebased = (summary: string, unreadFiles: string[] = []) =>
      run({ model: 'luna-5', diffScope: 'delta', summary, unreadFiles })
    expect(rebased(READ_AGAIN)).toBe('`luna-5` read 1 file again.')
    expect(rebased(BESIDE_A_PUSH)).toBe('`luna-5` read what the push changed and 1 file again.')
    expect(rebased(SAME)).toBe('`luna-5` checked the open findings again.')
    expect(rebased(SAME, ['src/big.ts'])).toBe('`luna-5` checked the open findings again.')
    const missed = 'Partial review — 1 of 2 sections could not be reviewed.'
    const nothingWhole = 'The same change as in aaaaaaa. For the rest that review still stands.'
    expect(rebased(`${missed}\n${READ_AGAIN}`)).toBe('`luna-5` read 1 file again.')
    expect(rebased(`${missed}\n${nothingWhole}`)).toBe('`luna-5` read part of the change again.')
  })
})
