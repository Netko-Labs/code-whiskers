import { describe, expect, test } from 'bun:test'
import { finding, review } from '../../../shared/review-fixtures'
import { findingsAsOf, roundLines } from '../../../shared/review-model'
import { isNothingOut, standingOut } from './brief'
import { settledGroups, settledNote, suggestionWords } from './findings'

const never = () => false

describe('findings that are no longer open', () => {
  const pushes = [
    review('ccccccc', 3, { fixedSinceLastRound: ['f-race'], withdrawnSinceLastRound: ['f-guess'] }),
    review('bbbbbbb', 2, { diffScope: 'delta' }),
    review('aaaaaaa', 1),
  ]
  const found = [
    finding('aaaaaaa', 'Retry loop races', { fingerprint: 'f-race' }),
    finding('aaaaaaa', 'Total may be null', { fingerprint: 'f-guess', file: 'src/total.ts' }),
    finding('aaaaaaa', 'Name is unclear', { severity: 'low', file: 'src/name.ts' }),
    finding('ccccccc', 'Leaks a handle', { file: 'src/file.ts' }),
  ]
  const [basis] = pushes
  if (!basis) throw new Error('No review')
  const rounds = roundLines(pushes, found)
  const entries = findingsAsOf(pushes, found, basis, ({ title }) => title === 'Name is unclear')

  test('fold by how they ended, each with the round it happened in', () => {
    const ended = settledGroups(entries).map(({ label, entries: own }) => [
      label,
      ...own.map((entry) => settledNote(entry, rounds)),
    ])
    expect(ended).toEqual([
      ['Fixed', 'fixed in round 3'],
      ['Answered', 'withdrawn in round 3', 'dismissed'],
    ])
  })

  test('a blocker a person answered was neither fixed nor withdrawn by the push after it', () => {
    const next = review('bbbbbbb', 2, { diffScope: 'delta', fixedSinceLastRound: [] })
    const raised = finding('aaaaaaa', 'Retry loop races', { fingerprint: 'f-race' })
    const [entry] = findingsAsOf([next, review('aaaaaaa', 1)], [raised], next, never)
    if (!entry) throw new Error('No finding')
    expect(settledGroups([entry]).map(({ label }) => label)).toEqual(['Answered'])
    expect(settledNote(entry, rounds)).toBe('answered after round 1')
  })

  test('one nobody looked at again says where it is from, not that it is fixed', () => {
    const middle = pushes[1]
    if (!middle) throw new Error('No review')
    const low = findingsAsOf(pushes, [found[2] ?? finding('a', 'x')], middle, never)
    expect(settledGroups(low).map(({ label }) => label)).toEqual(['Outdated'])
    expect(low.map((entry) => settledNote(entry, rounds))).toEqual(['last seen in round 1'])
  })

  test('a blocker that went away without a fix stands out before a merge', () => {
    const out = standingOut({ entries, basis }, undefined)
    expect(out.unfixed.map(({ finding: { title } }) => title)).toEqual(['Total may be null'])
    expect(isNothingOut(out)).toBe(false)
    expect(isNothingOut(standingOut({ entries: [], basis }, undefined))).toBe(true)
  })
})

test('suggestions say that they do not hold a merge, while there is one to hold', () => {
  expect(suggestionWords(1, false)).toBe('1 finding, and it does not hold the merge')
  expect(suggestionWords(3, false)).toBe('3 findings, none of them holds the merge')
  expect(suggestionWords(3, true)).toBe('3 findings')
})
