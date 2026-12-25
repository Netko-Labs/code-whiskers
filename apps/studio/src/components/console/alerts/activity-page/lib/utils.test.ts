import { describe, expect, test } from 'bun:test'
import type { ActivitySearchInput } from './types'
import { parseActivitySearch } from './utils'

describe('parseActivitySearch', () => {
  const parse = (search: object) => parseActivitySearch(search as ActivitySearchInput)
  const rule = '7d3c1d52-64ab-4f0f-9f0e-0b4a4d2f1a11'

  test('a filter survives the router parsing it as a number', () => {
    expect(parse({ missed: 1, rule })).toEqual({ missed: '1', rule })
  })

  test('what no rule or filter could mean leaves the list whole', () => {
    expect(parse({ missed: 'yes', rule: 'checkout' })).toEqual({})
    expect(parse({ rule: 12 })).toEqual({})
  })
})
