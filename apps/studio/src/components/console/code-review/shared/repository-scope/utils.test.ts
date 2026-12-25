import { expect, test } from 'bun:test'
import { repositoryLabels, repositoryReach } from './utils'

const PROJECT = { value: 'project:7', repository: null }
const known = { data: [], isError: false }
const asked = { data: undefined, isError: false }

test('everything, a repository and a linked project can be read at once', () => {
  expect(repositoryReach({ value: null, repository: null }, asked)).toBe('ready')
  expect(repositoryReach({ value: 'acme/web', repository: 'acme/web' }, asked)).toBe('ready')
  expect(repositoryReach({ value: 'project:7', repository: 'acme/web' }, known)).toBe('ready')
})

test('a name GitHub would not take is no repository, so the worker is not asked for it', () => {
  for (const name of ['checkout', 'repo:acme/web', 'acme/web/pulls']) {
    expect(repositoryReach({ value: name, repository: name }, known)).toBe('none')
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
