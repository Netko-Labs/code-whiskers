import { describe, expect, test } from 'bun:test'
import { draftError, draftOf, inputOf, newDraft, parsePaths, repositoryChoicesOf } from './drafts'
import { noteWith, repositoryWith, scopeOf } from './fixtures'

const SHOP = repositoryWith(42, 'shop')
const organizations = [
  { installationId: 7, login: 'acme' },
  { installationId: 8, login: 'Nori-Studio' },
] as never

describe('a new note', () => {
  test('starts in the repository the console is looking at', () => {
    const state = { organizations, repositories: [repositoryWith(9, 'site', 8), SHOP] }
    expect(newDraft(state, scopeOf('acme/Shop'))).toMatchObject({
      installationId: '7',
      repositoryId: '42',
      kind: 'context',
    })
    expect(newDraft(state, scopeOf('acme/site'))).toMatchObject({ installationId: '8' })
  })

  test('in a repository nobody connected it stays in that organization', () => {
    const state = { organizations, repositories: [SHOP] }
    expect(newDraft(state, scopeOf('nori-studio/site'))).toMatchObject({
      installationId: '8',
      repositoryId: '',
    })
  })

  test('without a scope it is for the whole first organization', () => {
    const state = { organizations, repositories: [SHOP] }
    expect(newDraft(state, scopeOf(null))).toMatchObject({ installationId: '7', repositoryId: '' })
    expect(newDraft({ organizations: [], repositories: [] }, scopeOf(null)).installationId).toBe('')
  })
})

test('folders split on commas and lines', () => {
  expect(parsePaths('src/billing/**, docs/**\n\n *.md ')).toEqual([
    'src/billing/**',
    'docs/**',
    '*.md',
  ])
})

test('a note goes into the form and back unchanged', () => {
  const draft = draftOf(noteWith({ repositoryId: 42, paths: ['src/**'] }))
  expect(inputOf(draft)).toEqual({
    installationId: 7,
    repositoryId: 42,
    kind: 'context',
    body: 'Storefront pages are public',
    paths: ['src/**'],
  })
  expect(inputOf({ ...draft, repositoryId: '' }).repositoryId).toBeNull()
})

test('what studio would refuse is said before asking it', () => {
  const draft = { ...draftOf(noteWith()), id: undefined }
  expect(draftError(draft)).toBeNull()
  expect(draftError({ ...draft, body: 'ok' })).toMatch(/sentence/)
  expect(draftError({ ...draft, body: 'a'.repeat(601) })).toMatch(/600/)
  expect(draftError({ ...draft, paths: Array(11).fill('a').join(',') })).toMatch(/folders/)
  expect(draftError({ ...draft, installationId: '' })).toMatch(/organization/)
})

test('the repository of a note stays on offer when GitHub no longer lists it', () => {
  const note = noteWith({ repositoryId: 99, repository: 'acme/gone' })
  const state = { repositories: [SHOP, repositoryWith(9, 'site', 8)], notes: [note] }
  expect(repositoryChoicesOf(draftOf(note), state)).toEqual([
    { value: '99', label: 'acme/gone' },
    { value: '42', label: 'acme/shop' },
  ])
  expect(repositoryChoicesOf(draftOf(noteWith()), state)).toEqual([
    { value: '42', label: 'acme/shop' },
  ])
})
