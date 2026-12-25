import { describe, expect, test } from 'bun:test'
import { resolveScope } from '../../../../shared/console-scope'
import type { MemorySearchInput } from '../types'
import { appliesIn, groupByKind, isShown, kindsOf, parseMemorySearch, toggleKind } from './filters'
import { hoursAgo, noteWith, scopeOf } from './fixtures'

const parse = (search: object) => parseMemorySearch(search as MemorySearchInput)
const ANY = { scope: scopeOf(null), kinds: [], query: '' }

describe('the address', () => {
  test('keeps what the page knows and drops the rest', () => {
    expect(parse({ tab: 'retired', kind: 'lesson,rule,nope', q: ' money ' })).toEqual({
      tab: 'retired',
      kind: 'rule,lesson',
      q: 'money',
    })
    expect(parse({ tab: 'all', kind: 'nope' })).toEqual({
      tab: undefined,
      kind: undefined,
      q: undefined,
    })
  })

  test('a kind toggles on and off, and the last one leaves it', () => {
    expect(toggleKind(undefined, 'lesson')).toBe('lesson')
    expect(toggleKind('lesson', 'rule')).toBe('rule,lesson')
    expect(toggleKind('rule,lesson', 'rule')).toBe('lesson')
    expect(toggleKind('lesson', 'lesson')).toBeUndefined()
    expect(kindsOf(undefined)).toEqual([])
  })
})

describe('a scope', () => {
  test("shows the repository's notes and those of its whole organization", () => {
    const scope = scopeOf('acme/shop')
    expect(appliesIn(scope, { organization: 'acme', repository: 'acme/shop' })).toBe(true)
    expect(appliesIn(scope, { organization: 'Acme', repository: null })).toBe(true)
    expect(appliesIn(scope, { organization: 'acme', repository: 'acme/site' })).toBe(false)
    expect(appliesIn(scope, { organization: 'other', repository: null })).toBe(false)
  })

  test('an organization reads its own notes and those of each of its repositories', () => {
    const scope = resolveScope(null, [], 'acme')
    expect(appliesIn(scope, { organization: 'Acme', repository: null })).toBe(true)
    expect(appliesIn(scope, { organization: 'acme', repository: 'acme/site' })).toBe(true)
    expect(appliesIn(scope, { organization: 'other', repository: 'other/site' })).toBe(false)
  })

  test('nothing applies to a project without a repository, and everything without a scope', () => {
    const project = scopeOf(null, ['1'])
    expect(appliesIn(project, { organization: 'acme', repository: null })).toBe(false)
    expect(appliesIn(scopeOf(null), { organization: 'acme', repository: null })).toBe(true)
  })
})

describe('text', () => {
  const note = noteWith({
    kind: 'rule',
    body: 'Money is integer cents',
    repository: 'acme/shop',
    paths: ['src/billing/**'],
    source: 'fix',
    sourceUrl: 'https://github.com/acme/shop/pull/409#discussion_r1',
  })

  test('finds a note by its words in any order, its folder, its author, its kind or its source', () => {
    for (const query of ['cents money', 'billing', 'mina', 'rules', '#409', 'ACME/shop']) {
      expect(isShown(note, { ...ANY, query })).toBe(true)
    }
    expect(isShown(note, { ...ANY, query: 'money float' })).toBe(false)
  })

  test('works together with the kind and the scope', () => {
    expect(isShown(note, { ...ANY, kinds: ['rule'], query: 'money' })).toBe(true)
    expect(isShown(note, { ...ANY, kinds: ['lesson'], query: 'money' })).toBe(false)
    expect(isShown(note, { ...ANY, scope: scopeOf('acme/site') })).toBe(false)
  })
})

test('kinds come in the order a review reads them, the most used note first', () => {
  const groups = groupByKind([
    noteWith({ id: 'c1' }),
    noteWith({ id: 'c2', uses: 5 }),
    noteWith({ id: 'c3', updatedAt: hoursAgo(1) }),
    noteWith({ id: 'r', kind: 'rule' }),
  ])
  expect(groups.map(({ kind, notes }) => [kind, ...notes.map(({ id }) => id)])).toEqual([
    ['rule', 'r'],
    ['context', 'c2', 'c3', 'c1'],
  ])
})
