import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import {
  canUndo,
  changeFailureWords,
  changesOf,
  changeWords,
  describeActivity,
  isEntryShown,
  placeOfEntry,
  repositoryNamer,
  undoneWords,
  wherePhraseOf,
} from './activity'
import { entryWith, hoursAgo, noteWith, repositoryWith, scopeOf } from './fixtures'

const nameOf = repositoryNamer([repositoryWith(42, 'shop'), repositoryWith(43, 'site')])
const RULE = { kind: 'rule', body: 'Money is cents', status: 'active' } as const

describe('one line per change', () => {
  test('reads as a sentence', () => {
    expect(describeActivity(entryWith())).toBe('Whiskers added a lesson')
    const deleted = entryWith({
      action: 'deleted',
      actorName: 'Mina Okafor',
      before: RULE,
      after: null,
    })
    expect(describeActivity(deleted)).toBe('Mina Okafor deleted a rule')
    const undone = entryWith({ action: 'undone', actorName: null })
    expect(describeActivity(undone)).toBe('Someone who left undid a change to a lesson')
  })

  test('says where the note applied, even when that repository is gone', () => {
    const at = (repositoryId: number | null) => entryWith({ after: { ...RULE, repositoryId } })
    expect(placeOfEntry(at(42), nameOf)).toBe('acme/shop')
    expect(placeOfEntry(at(null), nameOf)).toBe('Every repository in acme')
    expect(placeOfEntry(at(99), nameOf)).toBe('a repository that is not connected')
    expect(wherePhraseOf(at(42), nameOf)).toBe('in acme/shop')
    expect(wherePhraseOf(at(null), nameOf)).toBe('for every repository in acme')
  })

  test('an edit names everything it changed', () => {
    const entry = entryWith({
      action: 'edited',
      before: { ...RULE, repositoryId: 42, paths: ['src/**'] },
      after: { ...RULE, kind: 'preference', repositoryId: null, paths: [] },
    })
    expect(changesOf(entry, nameOf)).toEqual([
      { label: 'Kind', from: 'Rule', to: 'Preference' },
      { label: 'Applies to', from: 'acme/shop', to: 'Every repository in acme' },
      { label: 'Folders', from: '`src/**`', to: 'every file' },
    ])
    expect(changesOf(entryWith(), nameOf)).toEqual([])
  })
})

test('the filters of the page hold for its activity', () => {
  const entry = entryWith({ after: { ...RULE, repositoryId: 42, paths: ['src/billing/**'] } })
  const shown = (over: object) =>
    isEntryShown(entry, { scope: scopeOf(null), kinds: [], query: '', ...over }, nameOf)
  expect(shown({})).toBe(true)
  expect(shown({ scope: scopeOf('acme/shop') })).toBe(true)
  expect(shown({ scope: scopeOf('acme/site') })).toBe(false)
  expect(shown({ kinds: ['lesson'] })).toBe(false)
  expect(shown({ query: 'billing money' })).toBe(true)
  expect(shown({ query: 'stripe' })).toBe(false)
})

describe('undo', () => {
  test('is offered once, and only when there is something to put back', () => {
    expect(canUndo(entryWith(), true)).toBe(true)
    expect(canUndo(entryWith({ undoneAt: hoursAgo(0) }), true)).toBe(false)
    expect(canUndo(entryWith({ action: 'deleted', before: RULE, after: null }), false)).toBe(true)
    expect(canUndo(entryWith({ action: 'retired', before: null }), true)).toBe(false)
  })

  test('an added note that is gone has nothing left to take away', () => {
    expect(canUndo(entryWith(), false)).toBe(false)
  })

  test('an edit waits for the note to be there: only its deletion brings it back', () => {
    const edited = entryWith({ action: 'edited', before: RULE })
    expect(canUndo(edited, false)).toBe(false)
    expect(canUndo(edited, true)).toBe(true)
  })

  test('is offered for an undo too, so what it replaced is never lost', () => {
    const revived = entryWith({ action: 'undone' })
    expect(canUndo(revived, true)).toBe(true)
    expect(canUndo(revived, false)).toBe(false)
    expect(canUndo(entryWith({ action: 'undone', before: RULE, after: null }), false)).toBe(true)
  })
})

describe('a change says what it did', () => {
  const note = noteWith()

  test('to the note alone when no finding went along', () => {
    expect(changeWords({ kind: 'delete', note }, null)).toBe('Note deleted')
    expect(undoneWords(undefined)).toBe('Change undone')
  })

  test('and to the finding the note came from, which stands or falls with it', () => {
    expect(changeWords({ kind: 'delete', note }, { status: 'open', count: 1 })).toBe(
      'Note deleted. The finding it came from is open again.',
    )
    expect(changeWords({ kind: 'restore', note }, { status: 'dismissed', count: 1 })).toBe(
      'Back in use. The next review reads it. The finding it came from is dismissed again.',
    )
    expect(undoneWords({ status: 'open', count: 2 })).toBe(
      'Change undone. The 2 findings it came from are open again.',
    )
  })
})

test('a failed change says that nothing happened', () => {
  const note = noteWith()
  expect(changeFailureWords({ kind: 'retire', note }, new ResponseError('x', 500))).toBe(
    'Not retired: the server did not answer. Try again in a moment.',
  )
})
