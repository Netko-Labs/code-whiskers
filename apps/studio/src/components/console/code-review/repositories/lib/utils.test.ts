import { describe, expect, test } from 'bun:test'
import { repository, review } from '../../shared/review-fixtures'
import type { RepositoryListInput } from './types'
import {
  changeWords,
  docsPathsProblem,
  groupByOwner,
  isDefaultPaths,
  isSamePaths,
  parseDocsPaths,
  parseRepositorySearch,
  pathsShown,
  placeWords,
  repositoryEntries,
  repositoryListView,
  settingsBefore,
  settingWords,
  shownRepositories,
  tabCounts,
} from './utils'

const web = repository()
const api = repository({ id: 2, name: 'api', language: 'Rust', pushedAt: new Date(2_000) })
const dots = repository({ id: 3, owner: 'mokafor', name: 'dotfiles', isWatched: false })

describe('the address of the list', () => {
  test('knows two tabs and the search, and drops the rest', () => {
    const set = (input: object) =>
      Object.fromEntries(
        Object.entries(parseRepositorySearch({ ...input })).filter(([, value]) => value),
      )
    expect(set({ reviews: 'paused', q: ' web ' })).toEqual({ reviews: 'paused', q: 'web' })
    expect(set({ reviews: 'nope', q: '' })).toEqual({})
  })
})

describe('when each was last reviewed', () => {
  const lastReview = review('r1', 1)

  test('is matched in any case GitHub writes the name', () => {
    const [first] = repositoryEntries([web], [{ owner: 'acme', repo: 'Web', lastReview }])
    expect(first?.lastReview).toBe(lastReview)
  })

  test('is never only once the worker said so', () => {
    expect(repositoryEntries([web], [])[0]?.lastReview).toBeNull()
    expect(repositoryEntries([web], undefined)[0]?.lastReview).toBeUndefined()
  })
})

describe('the list', () => {
  const entries = repositoryEntries([web, api, dots], [])
  const names = (tab: 'all' | 'on' | 'paused', query = '') =>
    shownRepositories(entries, { tab, query }).map(({ slug }) => slug)

  test('is narrowed by the tab and by name, owner or language', () => {
    expect(names('on')).toEqual(['Acme/web', 'Acme/api'])
    expect(names('paused')).toEqual(['mokafor/dotfiles'])
    expect(names('all', 'rust')).toEqual(['Acme/api'])
    expect(names('all', ' ACME/w ')).toEqual(['Acme/web'])
    expect(tabCounts([web, api, dots])).toEqual({ all: 3, on: 2, paused: 1 })
  })

  test('stands under its owners, the last pushed first', () => {
    const groups = groupByOwner(entries).map(({ owner, entries: own }) => [
      owner,
      ...own.map(({ repository: { name } }) => name),
    ])
    expect(groups).toEqual([
      ['Acme', 'api', 'web'],
      ['mokafor', 'dotfiles'],
    ])
  })
})

describe('what there is to show', () => {
  const input: RepositoryListInput = {
    shown: 0,
    total: 0,
    isFailed: false,
    isSearched: false,
    isScopeEmpty: false,
    hasOrganization: true,
  }
  const view = (extra: Partial<RepositoryListInput>) => repositoryListView({ ...input, ...extra })

  test('unknown is not none: neither the repositories nor the installation', () => {
    expect(view({ total: undefined })).toBe('loading')
    expect(view({ total: undefined, isFailed: true })).toBe('failed')
    for (const isScopeEmpty of [false, true]) {
      const unread = { hasOrganization: undefined, isScopeEmpty }
      expect(view(unread)).toBe('loading')
      expect(view({ ...unread, isFailed: true })).toBe('failed')
    }
  })

  test('an App without repositories is not an App that is missing, nor an organization without', () => {
    expect(view({})).toBe('none-given')
    expect(view({ isScopeEmpty: true })).toBe('empty-scope')
    expect(view({ hasOrganization: false })).toBe('no-organization')
  })

  test('an empty tab is not an empty search, and a list outlives a failed refresh', () => {
    expect(view({ total: 3 })).toBe('empty-tab')
    expect(view({ total: 3, isSearched: true })).toBe('no-matches')
    expect(view({ total: 3, shown: 1, isFailed: true })).toBe('rows')
  })
})

describe('the settings in words', () => {
  test('one line says all three, and what matters while reviews are off', () => {
    expect(settingWords(web)).toBe('Reviews on, docs skipped, only people merge')
    expect(settingWords({ ...web, isDocsOnlySkipped: false, isAgentMergeAllowed: true })).toBe(
      'Reviews on, docs too, agents may merge',
    )
    expect(settingWords(dots)).toBe('Reviews paused')
    expect(settingWords({ ...dots, isAgentMergeAllowed: true })).toBe(
      'Reviews paused, agents may merge',
    )
  })

  test('a change says what comes of it, and can be taken back whole', () => {
    expect(changeWords(web, { isWatched: false })).toBe(
      'Reviews are paused for web: its next push gets no check',
    )
    expect(changeWords(web, { isDocsOnlySkipped: false })).toBe(
      'Docs-only pushes to web are read too',
    )
    expect(changeWords(web, { isAgentMergeAllowed: true })).toBe('Agents may merge in web')
    expect(changeWords(web, { docsPaths: ['*.txt'] })).toBe('What counts as docs in web is saved')
    expect(settingsBefore(web, { docsPaths: ['*.txt'] })).toEqual({ docsPaths: web.docsPaths })
    expect(settingsBefore(web, { isWatched: false })).toEqual({ isWatched: true })
  })

  test('a place is only told as far as GitHub knows it', () => {
    expect(placeWords(web)).toBe('')
    expect(placeWords(repository({ isPrivate: true, language: 'Go' }))).toBe('Private, Go')
  })
})

describe('what counts as docs', () => {
  test('is one pattern a line, without the blanks around it, each where it was typed last', () => {
    expect(parseDocsPaths('  *.md \n\n docs/**\r\n')).toEqual(['*.md', 'docs/**'])
    expect(parseDocsPaths('docs/**\n!docs/api/**\ndocs/**')).toEqual(['!docs/api/**', 'docs/**'])
  })

  test('is refused before it is sent, with the limit it went over', () => {
    expect(docsPathsProblem(['*.md'])).toBeUndefined()
    expect(docsPathsProblem([])).toBeUndefined()
    expect(docsPathsProblem(['x'.repeat(201)])).toBe('A pattern holds 200 characters at most.')
    const many = Array.from({ length: 31 }, (_, index) => `docs/${index}`)
    expect(docsPathsProblem(many)).toBe('A repository holds 30 patterns at most.')
  })

  test('is the same only in the same order, which decides what is taken out again', () => {
    expect(isDefaultPaths(['*.md', 'docs/**'])).toBe(true)
    expect(isDefaultPaths(['*.md'])).toBe(false)
    expect(isSamePaths(['docs/**', '!docs/api/**'], ['!docs/api/**', 'docs/**'])).toBe(false)
  })

  test('fits a row: the first two and how many more', () => {
    expect(pathsShown([])).toEqual({ names: 'no pattern', more: null })
    expect(pathsShown(['*.md', 'docs/**'])).toEqual({ names: '*.md, docs/**', more: null })
    const four = ['*.md', 'docs/**', '*.txt', 'adr/**']
    expect(pathsShown(four)).toEqual({ names: '*.md, docs/**', more: '+2' })
  })
})
