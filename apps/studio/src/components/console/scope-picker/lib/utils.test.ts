import { describe, expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { projectScopeValue, resolveScope } from '../../shared/console-scope'
import type { ScopeChoice } from './types'
import { currentChoice } from './utils'

const PROJECTS = [
  { id: '7', name: 'checkout-api', repository: 'acme/checkout' },
] as unknown as WhiskersProject[]
const ALL: ScopeChoice = {
  value: null,
  kind: 'all',
  label: 'All repositories',
  detail: '',
  count: 9,
}
const CHECKOUT: ScopeChoice = {
  value: 'acme/checkout',
  kind: 'repository',
  label: 'checkout',
  detail: 'acme/checkout',
  count: 4,
}
const current = (value: string | null) =>
  currentChoice(resolveScope(value, PROJECTS), [CHECKOUT], ALL)

describe('what the scope picker says is on', () => {
  test('nothing picked is everything, and a picked repository is that one', () => {
    expect(current(null)).toBe(ALL)
    expect(current('Acme/Checkout')).toBe(CHECKOUT)
  })

  test('a scope the list does not offer is still named, never called everything', () => {
    expect(current(projectScopeValue('7'))).toMatchObject({
      kind: 'project',
      label: 'checkout-api',
    })
    expect(current('other-org/pricing')).toMatchObject({ kind: 'repository', label: 'pricing' })
  })
})
