import { expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import { aftermathOf, byTrouble, entriesOf, shortened } from './utils'

const destination = (id: string, overrides: Partial<Integration> = {}): Integration => ({
  id,
  installationId: 1,
  organization: 'acme',
  kind: 'slack',
  name: `#${id}`,
  urlHost: 'hooks.slack.com',
  lastDeliveredAt: null,
  lastError: null,
  createdAt: new Date('2026-10-05T00:00:00Z'),
  ...overrides,
})

const rule = (name: string, overrides: Partial<AlertRule>) =>
  ({ name, installationId: 1, notifyAll: false, destinationIds: [], ...overrides }) as AlertRule

test('what fails is listed first, the rest by name', () => {
  const all = [
    destination('web', { isReadable: true }),
    destination('ops'),
    destination('pager', { lastError: 'answered 503' }),
    destination('siren', { isReadable: false }),
  ]
  expect(all.sort(byTrouble).map(({ id }) => id)).toEqual(['pager', 'siren', 'ops', 'web'])
})

test('each comes with the rules that tell it', () => {
  const [pager, ops] = entriesOf(
    [destination('pager'), destination('ops')],
    [rule('Everyone', { notifyAll: true }), rule('Ops only', { destinationIds: ['ops'] })],
  )
  expect(pager?.rules?.map(({ name }) => name)).toEqual(['Everyone'])
  expect(ops?.rules?.map(({ name }) => name)).toEqual(['Everyone', 'Ops only'])
})

test('deleting a destination names the rules it leaves with nobody apart from the others', () => {
  const all = [destination('ops'), destination('pager')]
  const rules = [
    rule('Everyone', { notifyAll: true }),
    rule('Ops only', { destinationIds: ['ops'] }),
    rule('Elsewhere', { notifyAll: true, installationId: 2 }),
  ]
  const ops = entriesOf(all, rules).find((entry) => entry.destination.id === 'ops')
  expect(ops && aftermathOf(ops, all)).toEqual({ silenced: ['Ops only'], others: ['Everyone'] })
  // The last one there is: even a rule that tells everyone is left with nobody.
  const [last] = entriesOf([destination('ops')], rules)
  expect(last && aftermathOf(last, [destination('ops')])?.silenced).toEqual([
    'Everyone',
    'Ops only',
  ])
})

test('rules that did not load are unknown, not absent', () => {
  const [ops] = entriesOf([destination('ops')], undefined)
  expect(ops && aftermathOf(ops, [destination('ops')])).toBeUndefined()
})

test('hundreds of rules are a few names and a number, never "and 1 more"', () => {
  const names = (count: number) => Array.from({ length: count }, (_, index) => `rule ${index}`)
  expect(shortened(names(308))).toEqual({ shown: names(6), more: 302 })
  expect(shortened(names(7))).toEqual({ shown: names(7), more: 0 })
  expect(shortened([])).toEqual({ shown: [], more: 0 })
})
