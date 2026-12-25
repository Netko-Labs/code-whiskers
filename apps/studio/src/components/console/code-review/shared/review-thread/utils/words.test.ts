import { describe, expect, test } from 'bun:test'
import { facts, review } from '../../review-fixtures'
import { type LoopFacts, roundLines } from '../../review-model'
import { basisNote, blockersTitle, roundName, suggestionWords } from './words'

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

describe('what is open', () => {
  const of = (extra: Partial<LoopFacts> = {}, basis = facts().settled) => ({
    facts: facts(extra),
    basis,
  })

  test('is work while this push can merge, and history once it is over or not the newest', () => {
    expect(blockersTitle(of())).toBe('To fix')
    expect(blockersTitle(of({ standing: 'merged' }))).toBe('Left open')
    expect(blockersTitle(of({}, review('a1', 0)))).toBe('Open after this push')
  })

  test('suggestions say that they do not hold a merge, while there is one to hold', () => {
    expect(suggestionWords(1, of())).toBe('1 finding, and it does not hold the merge')
    expect(suggestionWords(3, of())).toBe('3 findings, none of them holds the merge')
    expect(suggestionWords(3, of({ standing: 'closed' }))).toBe('3 findings')
    expect(suggestionWords(3, of({}, review('a1', 0)))).toBe('3 findings')
  })
})
