import { describe, expect, test } from 'bun:test'
import type { AlertFiring } from '@/integrations/alerts-api'
import type { ActivitySearchInput } from './types'
import { bandsOf, parseActivitySearch } from './utils'

const at = (iso: string) => ({ id: iso, createdAt: new Date(iso) }) as AlertFiring

test('bandsOf splits by the reader’s days, not by blocks of 24 hours', () => {
  const now = new Date('2026-12-23T09:00:00')
  const bands = bandsOf(
    [
      at('2026-12-23T00:01:00'),
      at('2026-12-22T23:59:00'),
      at('2026-12-22T00:00:00'),
      at('2026-12-21T23:59:00'),
      at('2026-12-17T00:00:00'),
      at('2026-12-16T23:59:00'),
    ],
    now,
  )
  expect(bands.map((band) => [band.label, band.firings.length])).toEqual([
    ['Today', 1],
    ['Yesterday', 2],
    ['This week', 2],
    ['Earlier', 1],
  ])
})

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
