import { describe, expect, test } from 'bun:test'
import { repositoryListStateOf, repositoryOptionsOf } from './repositories'

const REPOS = [
  { owner: 'acme', name: 'web' },
  { owner: 'acme', name: 'api' },
]

describe('repositoryOptionsOf', () => {
  test('sorted, with none first', () => {
    expect(repositoryOptionsOf(REPOS).map(({ value }) => value)).toEqual([
      '',
      'acme/api',
      'acme/web',
    ])
  })

  test('a linked repository GitHub no longer lists can still be kept', () => {
    expect(repositoryOptionsOf(REPOS, 'acme/gone').map(({ value }) => value)).toContain('acme/gone')
    expect(repositoryOptionsOf(REPOS, 'acme/web')).toHaveLength(3)
  })
})

describe('repositoryListStateOf', () => {
  test('a list that did not load is not a list with nothing in it', () => {
    expect(repositoryListStateOf(undefined, true)).toBe('failed')
    expect(repositoryListStateOf([], false)).toBe('empty')
  })

  test('a list that only failed to refresh can still be chosen from', () => {
    expect(repositoryListStateOf(REPOS, true)).toBe('ready')
  })
})
