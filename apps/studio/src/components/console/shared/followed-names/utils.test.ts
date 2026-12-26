import { describe, expect, test } from 'bun:test'
import type { KnownNames } from './types'
import { followNames, isRemembered, rememberNames } from './utils'

const ORGANIZATIONS = [
  { id: 7, name: 'Acme' },
  { id: 8, name: 'globex' },
]
const placesOf = (...names: string[]) => ({
  repositories: names.map((name, at) => ({ id: at + 1, name })),
  organizations: ORGANIZATIONS,
})
const known: KnownNames = { repositories: new Map(), organizations: new Map() }
rememberNames(known, placesOf('acme/web', 'acme/docs'))

describe('followNames', () => {
  test('a repository is followed to its new name, and to the organization that has it now', () => {
    const renamed = placesOf('acme/web', 'acme/handbook')
    expect(followNames({ scope: 'Acme/Docs' }, known, renamed)).toEqual({ scope: 'acme/handbook' })
    const given = placesOf('acme/web', 'globex/docs')
    expect(followNames({ scope: 'acme/docs', org: 'acme' }, known, given)).toEqual({
      scope: 'globex/docs',
      org: 'globex',
    })
  })

  test('an organization is, with what is picked in it, whichever list says so first', () => {
    const now = {
      ...placesOf('acme/web', 'acme/docs'),
      organizations: [{ id: 7, name: 'umbrella' }],
    }
    const org = 'umbrella'
    const picked = (scope?: string) => followNames({ org: 'acme', scope }, known, now)
    expect(picked()).toEqual({ org })
    expect(picked('acme/docs')).toEqual({ org, scope: 'umbrella/docs' })
    expect(picked('project:3')).toEqual({ org, scope: 'project:3' })
  })

  test('nothing moves for what is still there, gone, or never read under that name', () => {
    const now = placesOf('acme/web')
    for (const scope of ['ACME/web', 'acme/docs', 'acme/mistyped', 'project:2', undefined]) {
      expect(followNames({ scope, org: 'acme' }, known, now)).toBeNull()
    }
    const taken = placesOf('acme/web', 'acme/handbook', 'acme/docs')
    expect(followNames({ scope: 'acme/docs' }, known, taken)).toBeNull()
  })
})

test('what this tab has read is told from a name that was never anybody’s here', () => {
  expect(isRemembered({ scope: 'Acme/Docs', org: 'acme' }, known)).toBe(true)
  expect(isRemembered({ org: 'globex' }, known)).toBe(true)
  for (const scope of ['acme/mistyped', 'project:2', undefined]) {
    expect(isRemembered({ scope, org: scope && 'acme' }, known)).toBe(false)
  }
})
