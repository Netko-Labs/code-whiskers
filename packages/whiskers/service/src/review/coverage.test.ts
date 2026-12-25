import { describe, expect, test } from 'bun:test'
import {
  coverageOf,
  incompleteOf,
  isBase,
  isOnlyTooLong,
  isPartialSummary,
  isWhole,
  partialSummary,
  unreadNextStep,
  unreadPaths,
  withoutCoverage,
} from './coverage'
import type { ReviewCoverage } from './render'

const coverage = (unread: ReviewCoverage['unread'], reviewed = 3, total = 5): ReviewCoverage => ({
  reviewed,
  total,
  unread,
})
const LONG = { file: 'src/big.ts', reason: 'too_long' } as const
const FAILED = { file: 'src/api.ts', reason: 'failed' } as const

describe('partial reviews', () => {
  test('open their summary with the gap and the files nobody read', () => {
    const summary = partialSummary('Adds retries.', coverage([FAILED, LONG]))
    expect(summary.split('\n')).toEqual([
      'Partial review — 2 of 5 sections could not be reviewed.',
      'Not read in full: src/api.ts (no answer from the model), src/big.ts (too long).',
      'Adds retries.',
    ])
    expect(isPartialSummary(summary)).toBe(true)
    expect(withoutCoverage(summary)).toBe('Adds retries.')
    expect(isPartialSummary('Adds retries.')).toBe(false)
    expect(isPartialSummary(null)).toBe(false)
  })

  test('name each file once, and only the first ten', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...LONG, file: `src/${i}.ts` }))
    expect(unreadPaths(coverage([LONG, { ...LONG, reason: 'failed' }]))).toEqual(['src/big.ts'])
    expect(partialSummary('', coverage(many))).toContain('src/9.ts (too long) and 2 more.')
  })

  test('are only too long when nothing failed', () => {
    expect(isOnlyTooLong(coverage([LONG]))).toBe(true)
    expect(isOnlyTooLong(coverage([LONG, FAILED]))).toBe(false)
    expect(isOnlyTooLong(coverage([], 5))).toBe(false)
  })
})

describe('incompleteOf', () => {
  test('names a gap by what would fill it: another review, or a person', () => {
    const files = ['src/api.ts', 'src/big.ts']
    expect(incompleteOf(coverage([FAILED, LONG]))).toEqual({
      skipped: 2,
      total: 5,
      reason: 'no_answer',
      files,
    })
    expect(incompleteOf(coverage([LONG]))).toMatchObject({ reason: 'too_long', files: [files[1]] })
    expect(incompleteOf(coverage([], 5))).toBeNull()
  })

  test('lists fifty files at most and counts the others', () => {
    const many = Array.from({ length: 3_000 }, (_, i) => ({ ...FAILED, file: `src/${i}.ts` }))
    const gap = incompleteOf(coverage(many))
    expect(gap?.files).toEqual(many.slice(0, 50).map(({ file }) => file))
    expect(gap).toMatchObject({ reason: 'no_answer', more_files: 2_950 })
    expect(incompleteOf(coverage(many.slice(0, 50)))).not.toHaveProperty('more_files')
  })
})

describe('what gets a review past the files it did not read', () => {
  const next = (...unread: ReviewCoverage['unread']) => {
    const gap = incompleteOf(coverage(unread))
    return gap && unreadNextStep(gap)
  }

  test('is another review, or a person who read them and says so in the console', () => {
    expect(next(FAILED, LONG)).toBe('push again or comment `@code-whiskers review` to get it read')
    expect(next(LONG)).toMatch(
      /^a person has to read .*, then list it as not reviewed under \[Repositories]\(http.*\/console\/repositories\) .* press Re-run/,
    )
  })

  test('is a smaller change alone while GitHub does not even name them, however many it does', () => {
    const rest = { ...LONG, file: 'files past the first 3,000' }
    const many = Array.from({ length: 60 }, (_, i) => ({ ...LONG, file: `src/${i}.ts` }))
    const smaller =
      'a person has to read what is missing, and the check stays red until the change is smaller'
    expect(next(LONG, rest)).toBe(smaller)
    expect(next(...many, rest)).toBe(smaller)
  })
})

describe('isBase', () => {
  const partial = partialSummary('Adds retries.', coverage([LONG]))

  test('a whole review is one; a partial one is while what it missed is still too long', () => {
    expect(isBase({ summary: 'Adds retries.', unreadFiles: [] }, [])).toBe(true)
    expect(isBase({ summary: partial, unreadFiles: ['src/big.ts'] }, ['src/big.ts'])).toBe(true)
    expect(isBase({ summary: partial, unreadFiles: ['src/big.ts'] }, [])).toBe(false)
    expect(
      isBase({ summary: partial, unreadFiles: ['src/big.ts', 'src/api.ts'] }, ['src/big.ts']),
    ).toBe(false)
  })

  test('a partial one from before files were named is not', () => {
    expect(isBase({ summary: partial, unreadFiles: [] }, ['src/big.ts'])).toBe(false)
  })
})

describe('coverageOf', () => {
  test('reads back what a stored review says it missed', () => {
    const missed = coverage([FAILED, LONG])
    const summary = partialSummary('Adds retries.', missed)
    expect(coverageOf({ summary, unreadFiles: unreadPaths(missed) })).toEqual(missed)
  })

  test('is whole for a review that says nothing of it', () => {
    expect(isWhole(coverageOf({ summary: 'Adds retries.', unreadFiles: [] }))).toBe(true)
    expect(isWhole(coverageOf({ summary: null, unreadFiles: [] }))).toBe(true)
  })

  test('from before files were named still is not whole, nor called too long', () => {
    const summary = partialSummary('', coverage([]))
    const read = coverageOf({ summary, unreadFiles: [] })
    expect(isWhole(read)).toBe(false)
    expect(isOnlyTooLong(read)).toBe(false)
  })
})
