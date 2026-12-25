import { describe, expect, test } from 'bun:test'
import { facts } from '../../review-fixtures'
import type { LoopFacts, UnreadFile } from '../../review-model'
import { unreadGroups } from './utils'

describe('files nobody read', () => {
  const long: UnreadFile = { file: 'src/big.ts', reason: 'too_long' }
  const silent: UnreadFile = { file: 'src/api.ts', reason: 'no_answer' }
  const groups = (unread: UnreadFile[], extra: Partial<LoopFacts> = {}) => {
    const now = facts({ unread, ...extra })
    return unreadGroups({ facts: now, basis: now.settled })
  }
  const said = (unread: UnreadFile[], extra?: Partial<LoopFacts>) =>
    groups(unread, extra).map(({ title, description }) => `${title}. ${description}`)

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

  test('says only why once nothing is left to fix: the sentence above names who reads it', () => {
    const why = [
      'Nobody read this file. Too long for any review.',
      '1 file not read yet. The model did not answer.',
    ]
    expect(said([long, silent], { toFix: 0 })).toEqual(why)
    expect(said([long, silent], { toFix: 0, standing: 'needs_human' })).toEqual(why)
    const [read] = said([long], { toFix: 0, standing: 'reading' })
    expect(read).toContain('a person reads it before this merges')
  })

  test('can be listed once somebody read them, unless GitHub itself does not name them', () => {
    const listable = (unread: UnreadFile[], extra?: Partial<LoopFacts>) =>
      groups(unread, extra).map(({ isListable }) => isListable)
    const rest: UnreadFile = { file: 'files past the first 3,000', reason: 'too_long' }
    expect(listable([long, silent])).toEqual([true, false])
    expect(listable([long, rest])).toEqual([false])
    expect(listable([long], { standing: 'closed' })).toEqual([false])
  })

  test('promises nothing once the pull request is over', () => {
    expect(said([long, silent], { standing: 'closed' })).toEqual([
      'Nobody read this file. Too long for any review.',
      '1 file not read yet. The model did not answer.',
    ])
  })
})
