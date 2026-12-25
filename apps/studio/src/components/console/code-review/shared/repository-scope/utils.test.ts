import { expect, test } from 'bun:test'
import { repositoryLabels, repositoryReach } from './utils'

const PROJECT = { value: 'project:7', organization: null, repository: null }
const known = { data: [], isError: false }
const asked = { data: undefined, isError: false }

test('everything, a repository and a linked project can be read at once', () => {
  const readable = [
    { value: null, organization: null, repository: null },
    { value: 'acme/web', organization: null, repository: 'acme/web' },
    { ...PROJECT, repository: 'acme/web' },
  ]
  expect(readable.map((scope) => repositoryReach(scope, asked))).toEqual([
    'ready',
    'ready',
    'ready',
  ])
})

test('so can an organization, which is asked for by its own name', () => {
  const scope = { value: 'org:acme', organization: 'acme', repository: null }
  expect(repositoryReach(scope, asked)).toBe('ready')
})

test('a name GitHub would not take is no repository, so the worker is not asked for it', () => {
  for (const name of ['checkout', 'repo:acme/web', 'acme/web/pulls']) {
    const scope = { value: name, organization: null, repository: name }
    expect(repositoryReach(scope, known)).toBe('none')
  }
})

test('a project has no repository only once the projects are known', () => {
  expect(repositoryReach(PROJECT, asked)).toBe('resolving')
  expect(repositoryReach(PROJECT, { data: undefined, isError: true })).toBe('failed')
  expect(repositoryReach(PROJECT, known)).toBe('none')
})

test('a row names the owner only where two could be meant, and nothing the scope has said', () => {
  const everything = { repository: null }
  expect(repositoryLabels(everything, ['acme/web', 'Acme/api'])('acme/web')).toBe('web')
  const fork = repositoryLabels(everything, ['acme/web', 'mokafor/web'])
  expect([fork('acme/web'), fork('mokafor/web')]).toEqual(['acme/web', 'mokafor/web'])
  expect(repositoryLabels({ repository: 'acme/web' }, ['acme/web'])('acme/web')).toBeNull()
})
