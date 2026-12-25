import { describe, expect, test } from 'bun:test'
import { facts, review } from '../../review-fixtures'
import type { LoopFacts } from '../types'
import { inWords, loopSentence, loopWords } from './words'

const say = (extra: Partial<LoopFacts>, isPaused = false, now?: Date) =>
  loopSentence({ facts: facts(extra), isPaused, now })

const push = (extra: Parameters<typeof review>[2]) => review('a1b2c3d', 1, extra)
const partial = 'Partial review — 1 of 4 sections could not be reviewed.'
const tooLong = { file: 'src/big.ts', reason: 'too_long' } as const
const unanswered = { file: 'src/api.ts', reason: 'no_answer' } as const

test('small numbers are words, and one is singular', () => {
  expect(inWords(1, 'finding')).toBe('one finding')
  expect(inWords(10, 'finding')).toBe('ten findings')
  expect(inWords(21, 'finding')).toBe('21 findings')
})

describe('the sentence under the title', () => {
  test('findings left: which round it is, and that the next push is read by itself', () => {
    expect(say({})).toBe(
      'Round 2 of 5. Two findings left; Whiskers reads the next push on its own.',
    )
    expect(say({ standing: 'blocked', toFix: 3, critical: 1, round: 1 })).toBe(
      'Round 1 of 5. Three findings left, one of them critical; Whiskers reads the next push on its own.',
    )
    expect(say({ standing: 'blocked', toFix: 1, critical: 1, round: null })).toBe(
      'One critical finding left; Whiskers reads the next push on its own.',
    )
  })

  test('while reviews are paused it promises nothing', () => {
    expect(say({}, true)).toBe(
      'Round 2 of 5. Two findings left; reviews are paused, so nobody reads the next push.',
    )
    expect(say({ standing: 'unread', head: 'a1b2c3d4e5', review: null }, true)).toBe(
      'Nobody has read `a1b2c3d`, the newest push: reviews are paused for this repository.',
    )
  })

  test('files nobody read are said with the findings: fixing those is not enough', () => {
    expect(say({ toFix: 1, unread: [tooLong] })).toBe(
      'Round 2 of 5. One finding left, and one file not read; Whiskers reads the next push on its own.',
    )
    const over: Partial<LoopFacts> = { standing: 'needs_human', unread: [tooLong, unanswered] }
    expect(say({ ...over, round: 5 })).toBe(
      'Whiskers stopped after five rounds with two findings left, and two files not read. A person decides from here.',
    )
    expect(say({ ...over, round: 3, toFix: 1 })).toContain('open, and two files not read.')
  })

  test('nothing left to fix, but the model did not answer for a file: the next review tries it', () => {
    const settled = push({ summary: partial })
    expect(say({ toFix: 0, settled, unread: [unanswered] })).toBe(
      'Round 2 of 5. Nothing left to fix, but one file was not read; the next review tries it again.',
    )
    expect(say({ toFix: 0 })).toBe(
      'Round 2 of 5. Nothing left to fix; Whiskers updates its verdict on its own.',
    )
  })

  test('a file no review can read is left to a person, not to the next push', () => {
    const left = { toFix: 0, settled: push({ summary: partial }) }
    expect(say({ ...left, unread: [tooLong] })).toBe(
      'Round 2 of 5. Nothing left to fix, but one file was not read; a person reads it before this merges.',
    )
    const unnamed = { file: 'src/last.ts', reason: null }
    expect(say({ ...left, unread: [tooLong, unanswered] })).toBe(
      'Round 2 of 5. Nothing left to fix, but two files were not read; the next review tries one of them again.',
    )
    expect(say({ ...left, unread: [unnamed, unanswered] })).toContain('tries one of them again.')
    expect(say({ ...left, unread: [tooLong, unnamed] })).toContain('; a person reads them before')
    expect(say({ ...left, unread: [unanswered] }, true)).toContain('reviews are paused')
  })

  test('ready, with what is only a suggestion; a draft is never called ready', () => {
    const ready = { standing: 'mergeable', toFix: 0 } as const
    expect(say(ready)).toBe('Ready to merge.')
    expect(say({ ...ready, suggestions: 3 })).toBe(
      'Ready to merge. Three suggestions are still open.',
    )
    expect(say({ ...ready, isDraft: true })).toBe('Nothing left to fix. It is still a draft.')
  })

  test('handed over: why Whiskers stopped, and that a person decides', () => {
    const over = { standing: 'needs_human' } as const
    expect(say({ ...over, round: 5 })).toBe(
      'Whiskers stopped after five rounds with two findings left. A person decides from here.',
    )
    expect(say({ ...over, round: 3, toFix: 1 })).toBe(
      'Whiskers stopped: two pushes in a row left the same finding open. A person decides from here.',
    )
    expect(say({ ...over, toFix: 0, unread: [tooLong] })).toBe(
      'Nothing left to fix, but Whiskers could not read one file. A person reads it and decides from here.',
    )
    expect(say({ ...over, toFix: 0, settled: push({ summary: partial }) })).toBe(
      'Nothing left to fix, but Whiskers could not read part of the change. A person reads it and decides from here.',
    )
    expect(say({ ...over, toFix: 0 })).toBe(
      'Nothing left to fix; Whiskers updates its verdict on its own.',
    )
  })

  test('a push on its way: that it waits, or since when it is read', () => {
    const startedAt = new Date(10 * 60_000)
    const reading = { standing: 'reading', review: push({ startedAt }) } as const
    expect(say({ standing: 'queued', review: push({}) })).toBe(
      '`a1b2c3d` is waiting for its turn; Whiskers starts on its own.',
    )
    expect(say(reading, false, new Date(14.5 * 60_000))).toBe('Reading `a1b2c3d`, four minutes in.')
    expect(say(reading, false, startedAt)).toBe('Reading `a1b2c3d`, just started.')
    expect(say({ ...reading, review: push({}) })).toBe('Reading `a1b2c3d`.')
  })

  test('a failure and an interruption say why, and what to do', () => {
    const failed = (summary: string | null) =>
      say({ standing: 'failed', review: push({ status: 'failed', summary }) })
    expect(failed('the provider refused the key — check OPENAI_API_KEY')).toBe(
      'The review of `a1b2c3d` failed. The provider refused the key — check `OPENAI_API_KEY`. Run it again, or push.',
    )
    expect(failed('Interrupted: the worker stopped 3 times on this push.')).toBe(
      'The review of `a1b2c3d` was interrupted. The worker stopped 3 times on this push. Run it again, or push.',
    )
    expect(failed(null)).toBe('The review of `a1b2c3d` failed. Run it again, or push.')
  })

  test('a push nobody read says why it was dropped, or how to have it read', () => {
    const summary = 'The pull request was closed before this push was reviewed.'
    const dropped = push({ status: 'superseded', summary })
    expect(say({ standing: 'unread', review: dropped, head: dropped.headSha })).toBe(
      `\`a1b2c3d\` was not reviewed. ${summary}`,
    )
    expect(say({ standing: 'unread', head: 'f00ba4d11' })).toBe(
      'Nobody has read `f00ba4d`, the newest push. Run a review, or push again.',
    )
  })

  test('a commit read against another base branch was read, and says what changed', () => {
    const before = push({ baseRef: 'main' })
    const moved = { standing: 'unread', review: before, head: before.headSha } as const
    expect(say({ ...moved, base: 'release' })).toBe(
      'The base branch is `release` now, and `a1b2c3d` was read against `main`. Run a review, or push again.',
    )
    expect(say({ ...moved, base: 'release' }, true)).toBe(
      'The base branch is `release` now, and `a1b2c3d` was read against `main`: reviews are paused for this repository.',
    )
    expect(say({ ...moved, base: 'release', head: 'f00ba4d11' })).toBe(
      'Nobody has read `f00ba4d`, the newest push. Run a review, or push again.',
    )
  })

  test('once GitHub is done with it: how it ended, and what was never dealt with', () => {
    const settled = push({})
    const merged = { standing: 'merged', settled, head: settled.headSha } as const
    expect(say({ ...merged, toFix: 0, round: 4 })).toBe(
      'Merged after four rounds with nothing left to fix.',
    )
    expect(say(merged)).toBe('Merged with two findings left to fix.')
    expect(say({ ...merged, toFix: 0, round: 1, head: 'f00ba4d11' })).toBe(
      'Merged after one round. Nobody read its last push, `f00ba4d`.',
    )
    expect(say({ standing: 'merged', settled: null })).toBe('Merged before Whiskers read it.')
    expect(say({ standing: 'closed', toFix: 1 })).toBe(
      'Closed without merging. One finding was never fixed.',
    )
  })
})

describe('the same in a row', () => {
  const row = (extra: Partial<LoopFacts>) => loopWords(facts(extra), 3)

  test('what is left, and which push is read', () => {
    expect(row({})).toBe('2 to fix')
    expect(row({ standing: 'blocked', toFix: 1, critical: 1 })).toBe('1 critical to fix')
    expect(row({ standing: 'blocked', toFix: 3, critical: 1 })).toBe('3 to fix, 1 critical')
    expect(row({ toFix: 0, unread: [unanswered] })).toBe('1 file not read')
    expect(row({ toFix: 0, settled: push({ summary: partial }) })).toBe('Not read in full')
    expect(row({ standing: 'reading' })).toBe('Reading push 3')
    expect(row({ standing: 'queued' })).toBe('Push 3 waits its turn')
    expect(row({ standing: 'failed' })).toBe('Review failed')
  })

  test('the last finding was put away and nothing was left unread: the verdict follows', () => {
    expect(row({ toFix: 0 })).toBe('Verdict on its way')
    expect(row({ toFix: 0, standing: 'needs_human', round: 5 })).toBe('Verdict on its way')
  })

  test('what its band has said is left out: only what is new under it', () => {
    expect(row({ standing: 'unread', round: null })).toBe('')
    expect(row({ standing: 'unread', round: 2 })).toBe('Read up to round 2')
    const before = push({ baseRef: 'main' })
    const moved = { standing: 'unread', review: before, head: before.headSha } as const
    expect(row({ ...moved, base: 'release' })).toBe('Read against main')
    expect(row({ standing: 'mergeable', toFix: 0 })).toBe('')
    expect(row({ standing: 'mergeable', toFix: 0, suggestions: 3 })).toBe('3 suggestions')
    expect(row({ standing: 'mergeable', toFix: 0, isDraft: true })).toBe('Nothing left to fix')
  })

  test('why it needs a person', () => {
    expect(row({ standing: 'needs_human', round: 5 })).toBe('2 left after 5 rounds')
    expect(row({ standing: 'needs_human', round: 3 })).toBe('2 left, no progress')
    expect(row({ standing: 'needs_human', toFix: 0, unread: [tooLong] })).toBe('1 file nobody read')
  })

  test('one that is over is only worth words when something was left', () => {
    expect(row({ standing: 'merged' })).toBe('Merged with 2 to fix')
    expect(row({ standing: 'merged', toFix: 0 })).toBe('')
    expect(row({ standing: 'closed' })).toBe('2 never fixed')
  })
})
