import { describe, expect, test } from 'bun:test'
import { namedPlaces, pathsOf } from './places'

describe('namedPlaces', () => {
  test('finds files with and without lines, however they are written', () => {
    const text = [
      'Handled in `src/api/charge.ts:45-61` (see ./retry.ts:9), again in src/api/charge.ts:80.',
      'The route is apps/web/src/routes/$id.(tabs)/[slug].tsx, tested in (charge.test.ts:3).',
    ].join('\n')
    expect(namedPlaces(text)).toEqual([
      { path: 'src/api/charge.ts', lines: [45, 61, 80] },
      { path: 'retry.ts', lines: [9] },
      { path: 'apps/web/src/routes/$id.(tabs)/[slug].tsx', lines: [] },
      { path: 'charge.test.ts', lines: [3] },
    ])
  })

  test('takes no property, version, address or number for a file', () => {
    const text = 'items.length is 3.14 since v2.0.1, ask ana@acme.dev or e.g. docs; it is fine.'
    expect(namedPlaces(text)).toEqual([])
  })
})

describe('pathsOf', () => {
  test('tries it as written, as a changed file, then beside the finding', () => {
    const changed = ['packages/pay/src/charge.ts', 'packages/pay/src/recharge.ts']
    expect(pathsOf('charge.ts', 'packages/shop/src/cart.ts', changed)).toEqual([
      'charge.ts',
      'packages/pay/src/charge.ts',
      'packages/shop/src/charge.ts',
    ])
  })

  test('never leaves the repository', () => {
    expect(pathsOf('../../../etc/hosts.conf', 'src/cart.ts', [])).toEqual([])
    expect(pathsOf('/etc/hosts.conf', 'src/cart.ts', [])).toEqual(['src/etc/hosts.conf'])
    expect(pathsOf('../lib/tax.ts', 'src/cart/total.ts', [])).toEqual(['src/lib/tax.ts'])
  })
})
