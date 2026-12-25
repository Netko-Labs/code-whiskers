import { describe, expect, test } from 'bun:test'
import { review } from '../../../shared/review-fixtures'
import { roundLines } from '../../../shared/review-model'
import { basisNote, olderReviewNotice, roundFacts, roundName, runSentence } from './rounds'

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

describe('whose findings are on screen', () => {
  const read = review('aaaaaaa', 1)
  const running = review('bbbbbbb', 2, { status: 'running', completedAt: null })
  const rounds = roundLines([running, read], [])

  test('is said while a newer push is not read to its end', () => {
    expect(basisNote({ selected: running, basis: read, rounds })).toBe(
      'As of round 1, `aaaaaaa`, the last push that was read.',
    )
    expect(basisNote({ selected: read, basis: read, rounds })).toBeNull()
    expect(basisNote({ selected: running, basis: null, rounds })).toBeNull()
  })

  test('a docs-only pass is no round, so it goes by its commit', () => {
    const docs = review('ccccccc', 3, { diffScope: 'docs' })
    const lines = roundLines([docs, read], [])
    expect(roundName(lines, docs)).toBe('`ccccccc`')
    expect(basisNote({ selected: running, basis: docs, rounds: lines })).toBe(
      'As of `ccccccc`, the last push that was read.',
    )
  })
})

describe('the rounds', () => {
  test('say what they did, and nothing of what they did not', () => {
    const line = { review: review('a', 1), round: 1, isNewest: true }
    expect(roundFacts({ ...line, fixed: 2, withdrawn: 1, raised: 3 })).toBe(
      '2 fixed, 1 withdrawn, 3 raised',
    )
    expect(roundFacts({ ...line, fixed: 0, withdrawn: 0, raised: 0 })).toBe('')
  })

  test('say what they left unread, which holds a merge with nothing left to fix', () => {
    const partial = review('a', 1, { unreadFiles: ['src/a.ts', 'src/b.ts'] })
    const line = { review: partial, round: 1, isNewest: true, fixed: 0, withdrawn: 0, raised: 0 }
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
})
