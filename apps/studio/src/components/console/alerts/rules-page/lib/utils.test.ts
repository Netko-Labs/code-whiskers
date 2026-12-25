import { expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import { orderAfter } from '../../shared/steady-order'
import { byUrgency, newsOf } from './utils'

const HOUR_MS = 3_600_000
const ago = (hours: number) => new Date(Date.now() - hours * HOUR_MS)

const rule = (overrides: Partial<AlertRule>): AlertRule =>
  ({ id: '', state: 'armed', destinationCount: 1, lastFiredAt: null, ...overrides }) as AlertRule

test('firing first, then what has nobody to tell, muted last', () => {
  const rules = [
    rule({ id: 'muted', state: 'muted', lastFiredAt: ago(1) }),
    rule({ id: 'quiet' }),
    rule({ id: 'spoke', lastFiredAt: ago(5) }),
    rule({ id: 'waiting', state: 'waiting', destinationCount: undefined }),
    rule({ id: 'broken', destinationCount: 0 }),
    rule({ id: 'firing', state: 'firing' }),
  ]
  expect(rules.sort(byUrgency).map((entry) => entry.id)).toEqual([
    'firing',
    'waiting',
    'broken',
    'spoke',
    'quiet',
    'muted',
  ])
})

test('muting a rule leaves the list as it is, and the next alert sorts it again', () => {
  const loud = rule({ id: 'loud', state: 'firing', lastFiredAt: ago(1) })
  const calm = rule({ id: 'calm', lastFiredAt: ago(9) })
  const orderOf = (held: Parameters<typeof orderAfter>[0], ...rules: AlertRule[]) =>
    orderAfter(held, rules, byUrgency, newsOf)
  const opened = orderOf({ news: '', ids: [] }, calm, loud)
  expect(opened.ids).toEqual(['loud', 'calm'])

  const muted = rule({ ...loud, state: 'muted' })
  expect(orderOf(opened, muted, calm)).toBe(opened)
  expect(orderOf(opened, muted, rule({ ...calm, lastFiredAt: ago(0) })).ids).toEqual([
    'calm',
    'loud',
  ])
  expect(orderOf(opened, calm).ids).toEqual(['calm'])
})
