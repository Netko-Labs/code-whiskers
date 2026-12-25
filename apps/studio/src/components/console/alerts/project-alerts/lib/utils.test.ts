import { describe, expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import { rulesWatching, toldBy } from './utils'

const rule = (id: string, patch: Partial<AlertRule> = {}) =>
  ({
    id,
    installationId: 1,
    organization: 'acme',
    triggers: ['new_issue'],
    projectIds: [],
    notifyAll: true,
    destinationIds: [],
    state: 'armed',
    ...patch,
  }) as AlertRule

const place = (id: string, installationId = 1) =>
  ({ id, installationId, name: `#${id}` }) as Integration

const WEB = { id: '7', name: 'web', repository: 'Acme/web' }
const watching = (project: typeof WEB | { repository: null }, ...rules: AlertRule[]) =>
  rulesWatching({ ...WEB, ...project }, rules).map(({ id }) => id)

describe('rulesWatching', () => {
  test('the project’s own rule comes before the ones that watch every project', () => {
    expect(watching(WEB, rule('all'), rule('own', { projectIds: ['7'] }))).toEqual(['own', 'all'])
  })

  test('leaves out what looks at other projects, or at pull requests', () => {
    const others = rule('others', { projectIds: ['8'] })
    const reviews = rule('reviews', { triggers: ['needs_human'] })
    expect(watching(WEB, others, reviews)).toEqual([])
  })

  test('a rule over everything stays with its organization, unless the project is nobody’s', () => {
    const elsewhere = rule('elsewhere', { organization: 'other' })
    expect(watching(WEB, elsewhere)).toEqual([])
    expect(watching({ repository: null }, elsewhere)).toEqual(['elsewhere'])
  })
})

test('everyone those rules tell is named once, and a muted rule tells nobody', () => {
  const places = [place('ops'), place('dev'), place('away', 2)]
  const told = (...rules: AlertRule[]) => toldBy(rules, places).map(({ id }) => id)
  expect(told(rule('a'), rule('b'))).toEqual(['dev', 'ops'])
  expect(told(rule('a', { notifyAll: false, destinationIds: ['ops'] }))).toEqual(['ops'])
  expect(told(rule('a', { state: 'muted' }))).toEqual([])
})
