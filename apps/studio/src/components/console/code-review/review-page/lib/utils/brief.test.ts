import { describe, expect, test } from 'bun:test'
import { finding, review } from '../../../shared/review-fixtures'
import { findingsAsOf, roundLines, type UnreadFile } from '../../../shared/review-model'
import { DOCS_NOT_READ } from '../values'
import { changeLines, noteQuery, nothingOutWords, standingOut, unreadGroups } from './brief'

const never = () => false

describe('before a merge', () => {
  const brief = undefined

  test('what the last review went without is told, a push of docs nobody read included', () => {
    const note = { kind: 'context', body: 'Rates are daily.' }
    const cut = review('a', 1, { memorySkipped: [note], remarks: ['CI was not read.'] })
    expect(standingOut({ entries: [], basis: cut }, brief)).toMatchObject({
      remarks: ['CI was not read.'],
      skippedNotes: [note],
    })
    const docs = review('b', 2, { diffScope: 'docs' })
    expect(standingOut({ entries: [], basis: docs }, brief).remarks).toEqual([DOCS_NOT_READ])
  })

  test('nothing stands out for a reason, and for the right one', () => {
    const of = (...found: ReturnType<typeof finding>[]) =>
      nothingOutWords({
        entries: findingsAsOf([review('a', 1)], found, review('a', 1), never),
      })
    expect(of()).toBe('Nothing stands out: every file was read, and nothing was raised.')
    expect(of(finding('a', 'Slow', { severity: 'low' }))).toContain('held the merge.')
    expect(of(finding('a', 'Races'))).toContain('what held the merge is fixed.')
  })
})

describe('what the change does', () => {
  const first = review('a', 1, { summary: 'Adds the checkout.\n- Counts in cents.' })
  const second = review('b', 2, { diffScope: 'delta', summary: 'Rounds once.' })
  const docs = review('c', 3, { diffScope: 'docs', summary: 'Only docs changed.' })
  const rounds = roundLines([docs, second, first], [])

  test('is the whole change, then what the push added', () => {
    expect(changeLines({ rounds, basis: second })).toEqual([
      'Adds the checkout.',
      '- Counts in cents.',
      'Rounds once.',
    ])
  })

  test('says a line once, also when the push did the same again', () => {
    const again = review('d', 4, {
      diffScope: 'delta',
      summary: 'Rounds once.\nAdds the checkout.',
    })
    const lines = roundLines([again, second, first], [])
    expect(changeLines({ rounds: lines, basis: again })).toEqual([
      'Adds the checkout.',
      '- Counts in cents.',
      'Rounds once.',
    ])
  })

  test('is not what a docs-only pass said of itself', () => {
    expect(changeLines({ rounds, basis: docs })).toEqual([
      'Adds the checkout.',
      '- Counts in cents.',
    ])
  })

  test('is unknown before anything was read', () => {
    expect(changeLines({ rounds, basis: null })).toEqual([])
  })
})

describe('files nobody read', () => {
  const long: UnreadFile = { file: 'src/big.ts', reason: 'too_long' }
  const silent: UnreadFile = { file: 'src/api.ts', reason: 'no_answer' }
  const said = (files: UnreadFile[], isOpen = true) =>
    unreadGroups(files, isOpen).map(({ title, description }) => `${title}. ${description}`)

  test('one too long goes to a person, one without an answer is read next time', () => {
    expect(said([long, silent])).toEqual([
      'Nobody read this file. Too long for any review: a person reads it before this merges.',
      '1 file not read yet. The model did not answer. The next review tries again.',
    ])
  })

  test('without a reason it claims none', () => {
    expect(said([{ file: 'src/x.ts', reason: null }, long])).toEqual([
      'Nobody read these 2 files. No review reads all of it: a person reads them before this merges.',
    ])
  })

  test('promises nothing once the pull request is over', () => {
    expect(said([long, silent], false)).toEqual([
      'Nobody read this file. Too long for any review.',
      '1 file not read yet. The model did not answer.',
    ])
  })
})

test('a note is found again by its first words', () => {
  expect(noteQuery('  Money is counted in cents,\n never in floats, all the way down  ')).toBe(
    'Money is counted in cents, never in floats,',
  )
})
