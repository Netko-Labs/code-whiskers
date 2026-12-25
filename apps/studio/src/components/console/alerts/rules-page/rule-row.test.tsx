import { expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import { renderPage } from '@/shared/render-page'
import { RuleRow } from './rule-row'

const AT = new Date('2026-10-05T10:00:00Z')

const RULE: AlertRule = {
  id: 'rule-1',
  installationId: 1,
  organization: 'acme-labs',
  name: 'Production issues',
  triggers: ['new_issue'],
  projectIds: [],
  environment: null,
  minLevel: null,
  release: null,
  threshold: 100,
  windowMinutes: 60,
  notifyAll: true,
  destinationIds: [],
  actionIntervalMinutes: 30,
  defaultFor: null,
  state: 'armed',
  lastFiredAt: null,
  lastEvaluatedAt: null,
  createdAt: AT,
  updatedAt: AT,
}

test('a rule is one row to the arrow keys, its switch beside the link and under the filter bar', async () => {
  const html = await renderPage(
    <RuleRow
      entry={{ rule: RULE, names: { projects: [], destinations: ['#alerts'] } }}
      isOwnerShown={false}
      onMutedChange={() => {}}
    />,
  )
  const link = html.slice(html.indexOf('<a '), html.indexOf('</a>'))
  expect(html.match(/data-slot="data-row"/g)).toHaveLength(1)
  expect(link).toContain('href="/console/alerts/rule-1"')
  expect(link).not.toContain('role="switch"')
  expect(html).toContain('role="switch"')
  expect(html).not.toContain('z-10')
})

test('its switch is named after the rule, and only its state says whether it is armed', async () => {
  const switchOf = async (state: AlertRule['state']) => {
    const html = await renderPage(
      <RuleRow
        entry={{ rule: { ...RULE, state }, names: { projects: [], destinations: [] } }}
        isOwnerShown={false}
        onMutedChange={() => {}}
      />,
    )
    return html.match(/<[^>]*role="switch"[^>]*>/)?.[0]
  }
  const [armed, muted] = await Promise.all([switchOf('armed'), switchOf('muted')])
  expect(armed).toContain('aria-label="Arm Production issues"')
  expect(armed).toContain('aria-checked="true"')
  expect(muted).toContain('aria-label="Arm Production issues"')
  expect(muted).toContain('aria-checked="false"')
})

test('a rule that waits for a destination says so, and is not switched off', async () => {
  const html = await renderPage(
    <RuleRow
      entry={{ rule: { ...RULE, state: 'waiting' }, names: { projects: [], destinations: [] } }}
      isOwnerShown={false}
      onMutedChange={() => {}}
    />,
  )
  expect(html).toContain('Waiting for a destination')
  expect(html).toContain('aria-checked="true"')
})
