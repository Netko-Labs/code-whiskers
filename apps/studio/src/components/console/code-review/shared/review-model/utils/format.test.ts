import { describe, expect, test } from 'bun:test'
import { review } from '../../review-fixtures'
import {
  blobUrl,
  isInterrupted,
  isLeftToPerson,
  readingTime,
  summaryLines,
  unreadFilesOf,
} from './format'

const partial = (names: string) =>
  `Partial review — 2 of 9 sections could not be reviewed.\nNot read in full: ${names}.\n- one\n• two`

describe('what a partial review left out', () => {
  test('is not among what the change does', () => {
    expect(summaryLines(partial('src/big.ts (too long)'))).toEqual(['- one', '- two'])
    expect(summaryLines('Reads carts in cents.\n\nRounds once.')).toEqual([
      'Reads carts in cents.',
      'Rounds once.',
    ])
  })

  test('each file with the reason the summary gives, also those it had no room to name', () => {
    const summary = partial('src/big.ts (too long), src/api.ts (no answer from the model)')
    const unreadFiles = ['src/big.ts', 'src/api.ts', 'src/last.ts']
    expect(unreadFilesOf(review('a', 1, { summary, unreadFiles }))).toEqual([
      { file: 'src/big.ts', reason: 'too_long' },
      { file: 'src/api.ts', reason: 'no_answer' },
      { file: 'src/last.ts', reason: null },
    ])
  })

  test('a review from before the files were kept still names them', () => {
    const summary = partial(
      'src/big.ts (too long), src/api.ts (no answer from the model) and 2 more',
    )
    expect(unreadFilesOf(review('a', 1, { summary, unreadFiles: [] }))).toEqual([
      { file: 'src/big.ts', reason: 'too_long' },
      { file: 'src/api.ts', reason: 'no_answer' },
    ])
    expect(unreadFilesOf(review('a', 1))).toEqual([])
  })

  test('only what is too long to read is left to a person', () => {
    const tooLong = { file: 'src/big.ts', reason: 'too_long' } as const
    const unanswered = { file: 'src/api.ts', reason: 'no_answer' } as const
    expect(isLeftToPerson([tooLong])).toBe(true)
    expect(isLeftToPerson([tooLong, unanswered])).toBe(false)
    expect(isLeftToPerson([])).toBe(false)
  })
})

test('a file is found on GitHub whatever its name holds', () => {
  const root = 'https://github.com/Acme/web/blob/a1b2c3d'
  expect(blobUrl('Acme/web', 'a1b2c3d', 'src/C#/why?.cs', 4)).toBe(`${root}/src/C%23/why%3F.cs#L4`)
  expect(blobUrl('Acme/web', 'a1b2c3d', 'app/[id]/a b.tsx')).toBe(`${root}/app/%5Bid%5D/a%20b.tsx`)
})

test('a run takes as long as it was read, not as long as it waited', () => {
  const at = (seconds: number) => new Date(seconds * 1000)
  expect(readingTime({ startedAt: at(600), completedAt: at(648) })).toBe('48s')
  expect(readingTime({ startedAt: at(0), completedAt: at(260) })).toBe('4m')
  expect(readingTime({ startedAt: null, completedAt: at(260) })).toBeNull()
})

test('a review its worker did not finish is told from one that failed', () => {
  expect(isInterrupted({ summary: 'Interrupted: the worker stopped 3 times on this push.' })).toBe(
    true,
  )
  expect(isInterrupted({ summary: 'The model did not answer in time.' })).toBe(false)
  expect(isInterrupted({ summary: null })).toBe(false)
})
