import { expect, test } from 'bun:test'
import type { Integration } from '@/integrations/studio-api'
import { isProjectOf, isUnanswered, namesOf } from './utils'

const destination = (id: string, installationId = 1) =>
  ({ id, installationId, name: `#${id}` }) as Integration

const rule = {
  installationId: 1,
  projectIds: ['7'],
  notifyAll: false,
  destinationIds: ['web', 'ops'],
}

test('a failed read that is tried again is not a first load', () => {
  expect(isUnanswered({ isPending: true, errorUpdateCount: 0 })).toBe(true)
  expect(isUnanswered({ isPending: true, errorUpdateCount: 1 })).toBe(false)
  expect(isUnanswered({ isPending: false, errorUpdateCount: 0 })).toBe(false)
})

test('a project belongs to the owner of its repository, and to everyone without one', () => {
  expect(isProjectOf('acme', { repository: 'Acme/web' })).toBe(true)
  expect(isProjectOf('other', { repository: 'acme/web' })).toBe(false)
  expect(isProjectOf(undefined, { repository: 'acme/web' })).toBe(false)
  expect(isProjectOf('other', { repository: null })).toBe(true)
})

test('destinations are read out in one order, and only those of the rule’s organization', () => {
  const all = [destination('web'), destination('ops'), destination('elsewhere', 2)]
  expect(namesOf(rule, [], all).destinations).toEqual(['#ops', '#web'])
  expect(namesOf({ ...rule, notifyAll: true }, [], all).destinations).toEqual(['#ops', '#web'])
})

test('what did not load is counted or shown by its id, never as nobody or everywhere', () => {
  expect(namesOf(rule, undefined, undefined)).toEqual({ projects: ['project 7'], destinations: 2 })
  expect(
    namesOf({ ...rule, notifyAll: true, destinationCount: 4 }, undefined, undefined).destinations,
  ).toBe(4)
})
