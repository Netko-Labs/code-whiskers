import { describe, expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { projectScopeValue, resolveScope } from '../../shared/console-scope'
import type { ScopeChoice } from './types'
import { currentChoice, everythingIn, repositoryChoices, stateOf } from './utils'

const PROJECTS = [
  { id: '7', name: 'checkout-api', repository: 'acme/checkout' },
] as unknown as WhiskersProject[]
const ALL: ScopeChoice = { value: null, kind: 'all', label: 'All repos', count: 9 }
const CHECKOUT: ScopeChoice = {
  value: 'acme/checkout',
  kind: 'repository',
  label: 'checkout',
  count: 4,
}
const current = (value: string | null) =>
  currentChoice(resolveScope(value, PROJECTS), [CHECKOUT], ALL)

describe('what the scope picker says is on', () => {
  test('nothing picked is everything, and a picked repository is that one', () => {
    expect(current(null)).toBe(ALL)
    expect(current('Acme/Checkout')).toBe(CHECKOUT)
  })

  test('an organization is all of it, never one of its repositories', () => {
    const scope = resolveScope(null, PROJECTS, 'acme')
    const all = everythingIn(scope, { count: 4, isFloor: true })
    expect(currentChoice(scope, [CHECKOUT], all)).toBe(all)
    expect(all).toMatchObject({ value: null, label: 'All of acme', count: 4, isFloor: true })
    expect(everythingIn(resolveScope(null, []), { count: 9 }).label).toBe('All repos')
  })

  test('a scope the list does not offer is still named, never called everything', () => {
    expect(current(projectScopeValue('7'))).toMatchObject({
      kind: 'project',
      label: 'checkout-api',
    })
    expect(current('other-org/pricing')).toMatchObject({ kind: 'repository', label: 'pricing' })
  })
})

describe('the repositories on offer', () => {
  const waiting: Record<string, number> = { 'acme/storefront': 5, 'acme/checkout': 2 }
  const offer = (...slugs: string[]) =>
    repositoryChoices(slugs, (slug) => ({ count: waiting[slug] ?? 0 }))

  test('those that need somebody come first, then by name', () => {
    expect(
      offer('acme/tokens', 'acme/checkout', 'acme/billing', 'acme/storefront').map(
        ({ label }) => label,
      ),
    ).toEqual(['storefront', 'checkout', 'billing', 'tokens'])
  })

  test('two spellings are one repository, named as GitHub names it', () => {
    expect(offer('Acme/Checkout', 'acme/checkout').map(({ value }) => value)).toEqual([
      'Acme/Checkout',
    ])
  })

  test('the owner is only said while the list holds another one', () => {
    const owners = (...slugs: string[]) => offer(...slugs).map(({ owner }) => owner)
    expect(owners('acme/checkout', 'ACME/tokens')).toEqual([undefined, undefined])
    expect(owners('acme/tools', 'mina/tools')).toEqual(['acme', 'mina'])
  })
})

test('a list that is short says why, unless what it had before is still there', () => {
  const read = (data: unknown, isError = false) => ({ data, isError })
  expect(stateOf([read([]), read([])])).toBe('ready')
  expect(stateOf([read(undefined), read([])])).toBe('loading')
  expect(stateOf([read(undefined), read(undefined, true)])).toBe('failed')
  expect(stateOf([read([], true), read([])])).toBe('ready')
})
