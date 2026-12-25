import { expect, test } from 'bun:test'
import { type AlertFiring, alertFiringsQuery } from '@/integrations/alerts-api'
import { renderPage } from '@/shared/render-page'
import { ActivityPage } from './activity-page'

const FIRED = {
  id: '1',
  ruleId: null,
  ruleName: 'Production issues',
  trigger: 'new_issue',
  projectId: null,
  title: 'Checkout failed',
  text: '',
  status: 'delivered',
  deliveries: [],
  createdAt: new Date(),
} as unknown as AlertFiring

test('a day has no count: the list ends where a page does, and its last day goes on after it', async () => {
  const html = await renderPage(<ActivityPage search={{}} />, {
    seed: (client) => client.setQueryData(alertFiringsQuery().queryKey, [FIRED]),
  })
  const today = html.slice(html.indexOf('>Today<'), html.indexOf('Checkout failed'))
  expect(today).toStartWith('>Today<')
  expect(today).not.toContain('tabular-nums')
})
