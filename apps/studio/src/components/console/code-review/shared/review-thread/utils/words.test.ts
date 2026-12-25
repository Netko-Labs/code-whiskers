import { describe, expect, test } from 'bun:test'
import { facts, review } from '../../review-fixtures'
import { type LoopFacts, roundLines } from '../../review-model'
import { basisNote, blockersTitle, roundName, suggestionWords } from './words'

describe('whose findings are on screen', () => {
  const read = review('aaaaaaa', 1)
  const running = review('bbbbbbb', 2, { status: 'running', completedAt: null })
  const rounds = roundLines([running, read], [])
  const standsWith = (settled: LoopFacts['settled'], head = settled?.headSha ?? null) =>
    facts({ settled, head })

  test('is said while a newer push is not read to its end', () => {
    const now = { facts: standsWith(read, running.headSha), rounds }
    expect(basisNote({ ...now, selected: running, basis: read })).toBe(
      'As of round 1, `aaaaaaa`, the last review that finished.',
    )
    expect(basisNote({ ...now, selected: running, basis: null })).toBeNull()
  })

  test('is said when nobody was asked to read the newest push, and not once it is read', () => {
    const on = { selected: read, basis: read, rounds }
    expect(basisNote({ ...on, facts: standsWith(read, 'ddddddd') })).toBe(
      'As of round 1, `aaaaaaa`, the last review that finished.',
    )
    expect(basisNote({ ...on, facts: standsWith(read) })).toBeNull()
    expect(basisNote({ ...on, facts: standsWith(read, null) })).toBeNull()
  })

  test('an older push somebody opened is not the last that was read', () => {
    const settled = review('ccccccc', 3)
    const opened = { selected: read, basis: read, rounds: roundLines([settled, read], []) }
    expect(basisNote({ ...opened, facts: standsWith(settled, 'ddddddd') })).toBeNull()
  })

  test('a docs-only pass is no round, so it goes by its commit', () => {
    const docs = review('ccccccc', 3, { diffScope: 'docs' })
    const lines = roundLines([docs, read], [])
    expect(roundName(lines, docs)).toBe('`ccccccc`')
    const now = { facts: standsWith(docs, running.headSha), rounds: lines }
    expect(basisNote({ ...now, selected: running, basis: docs })).toBe(
      'As of `ccccccc`, the last review that finished.',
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
