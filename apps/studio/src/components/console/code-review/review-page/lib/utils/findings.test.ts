import { describe, expect, test } from 'bun:test'
import { answered, finding, review } from '../../../shared/review-fixtures'
import { findingsAsOf, roundLines } from '../../../shared/review-model'
import { isNothingOut, standingOut } from './brief'
import { settledGroups, settledNote } from './findings'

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

  test('one answered on GitHub says how, and by whom as far as GitHub does', () => {
    const push = review('aaaaaaa', 1)
    const noteOf = (how: string, by: string | null, basis = push) => {
      const raised = finding('aaaaaaa', 'Retry loop races', { fingerprint: 'f-race' })
      const [entry] = findingsAsOf([basis], [answered(raised, { how, by })], basis, never)
      return entry && settledNote(entry, rounds)
    }
    expect(noteOf('resolved', 'ada')).toBe('resolved on GitHub by @ada')
    expect(noteOf('replied', 'ada')).toBe('answered on GitHub by @ada')
    expect(noteOf('downvoted', 'ada')).toBe('answered on GitHub by @ada')
    expect(noteOf('resolved', null)).toBe('resolved on GitHub')
    expect(noteOf('gone', null)).toBe('comment deleted on GitHub')
    expect(noteOf('a way this bundle does not know', 'ada')).toBe('answered on GitHub by @ada')

    const withdrawn = review('aaaaaaa', 1, { withdrawnSinceLastRound: ['f-race'] })
    expect(noteOf('withdrawn', 'laptop', withdrawn)).toBe(
      'withdrawn after an objection from laptop',
    )
    expect(noteOf('withdrawn', null, withdrawn)).toBe('withdrawn in round 1')
    expect(noteOf('resolved', 'ada', withdrawn)).toBe('withdrawn in round 1')
  })

  test('one dismissed on GitHub says by whom, and leaves the reason to the opened row', () => {
    const push = review('aaaaaaa', 1)
    const [entry] = findingsAsOf([push], [finding('aaaaaaa', 'Leaks a handle')], push, () => true)
    const noteOf = (dismissal: string | null) =>
      entry && settledNote({ ...entry, dismissal }, rounds)
    expect(noteOf('ignored on GitHub by @ada: closed by the pool')).toBe(
      'ignored on GitHub by @ada',
    )
    expect(noteOf('ignored on GitHub by @ada')).toBe('ignored on GitHub by @ada')
    expect(noteOf(null)).toBe('dismissed')
  })

  test('one that no later review raised says where it is from, not that it is fixed', () => {
    const middle = pushes[1]
    if (!middle) throw new Error('No review')
    const low = findingsAsOf(pushes, [found[2] ?? finding('a', 'x')], middle, never)
    expect(settledGroups(low).map(({ label }) => label)).toEqual(['Not raised again'])
    expect(low.map((entry) => settledNote(entry, rounds))).toEqual(['last seen in round 1'])
  })

  test('a blocker that went away without a check stands out before a merge', () => {
    const leak = answered(finding('ccccccc', 'Leaks a handle', { fingerprint: 'f-leak' }))
    const left = findingsAsOf(pushes, [...found.slice(0, 3), leak], basis, never)
    const out = standingOut({ entries: left, basis }, undefined)
    expect(out.unfixed.map(({ finding: { title } }) => title)).toEqual(['Leaks a handle'])
    expect(isNothingOut(out)).toBe(false)
  })

  test('one that was withdrawn does not: that was a second look at the code', () => {
    expect(entries.map(({ finding: { title } }) => title)).toContain('Total may be null')
    expect(isNothingOut(standingOut({ entries, basis }, undefined))).toBe(true)
  })
})
