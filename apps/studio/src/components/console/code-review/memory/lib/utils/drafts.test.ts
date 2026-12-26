import { describe, expect, test } from 'bun:test'
import { resolveScope } from '../../../../shared/console-scope'
import {
  draftOf,
  inputOf,
  newDraft,
  parsePaths,
  patchOf,
  problemsOf,
  repositoryChoicesOf,
} from './drafts'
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

  test('with an organization picked it is for all of that one', () => {
    const state = { organizations, repositories: [SHOP] }
    expect(newDraft(state, resolveScope(null, [], 'nori-studio'))).toMatchObject({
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

test('a comma inside braces is part of the glob', () => {
  const paths = ['src/{cart,checkout}/**', 'docs/**']
  expect(parsePaths('src/{cart,checkout}/**, docs/**')).toEqual(paths)
  expect(inputOf(draftOf(noteWith({ paths }))).paths).toEqual(paths)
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

test('an edit sends what was changed, so the words of a colleague are not undone with it', () => {
  const opened = draftOf(noteWith({ repositoryId: 42, paths: ['src/**'] }))
  expect(patchOf(opened, { ...opened, paths: 'src/**, docs/**' })).toEqual({
    paths: ['src/**', 'docs/**'],
  })
  expect(patchOf(opened, { ...opened, repositoryId: '' })).toEqual({ repositoryId: null })
  expect(patchOf(opened, { ...opened, body: `${opened.body} ` })).toEqual({})
})

test('what studio would refuse is said before asking it', () => {
  const draft = { ...draftOf(noteWith()), id: undefined }
  expect(problemsOf(draft)).toEqual({})
  expect(problemsOf({ ...draft, body: 'ok' }).body).toMatch(/sentence/)
  expect(problemsOf({ ...draft, body: 'a'.repeat(601) }).body).toMatch(/601 .* 600/)
  expect(
    problemsOf({ ...draft, paths: Array.from({ length: 11 }, (_, i) => `src/${i}`).join(',') })
      .paths,
  ).toMatch(/11 folders/)
  expect(problemsOf({ ...draft, installationId: '' })).toHaveProperty('installationId')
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

test('the form keeps each path once in the order it was first given', () => {
  const draft = draftOf(noteWith({ paths: ['src/**', 'src/**'] }))
  expect(draft.paths).toBe('src/**')
  expect(inputOf({ ...draft, paths: 'src/**, docs/**, src/**\n docs/**' }).paths).toEqual([
    'src/**',
    'docs/**',
  ])
  expect(problemsOf({ ...draft, paths: Array(11).fill('src/**').join(',') })).toEqual({})
})
