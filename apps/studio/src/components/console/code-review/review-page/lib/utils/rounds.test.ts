import { describe, expect, test } from 'bun:test'
import { review } from '../../../shared/review-fixtures'
import { olderReviewNotice, roundFacts, runSentence } from './rounds'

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

  test('that left files out read a part, not the whole', () => {
    const unreadFiles = ['src/rates.ts']
    expect(run({ model: 'luna-5', unreadFiles })).toBe('`luna-5` read part of the change.')
    expect(run({ model: 'luna-5', diffScope: 'delta', unreadFiles })).toBe(
      '`luna-5` read part of what the push changed.',
    )
    const summary = 'Partial review — 1 of 4 sections could not be reviewed.'
    expect(run({ model: 'luna-5', summary })).toBe('`luna-5` read part of the change.')
  })
})
