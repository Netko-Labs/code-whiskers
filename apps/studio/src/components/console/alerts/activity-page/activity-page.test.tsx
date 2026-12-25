import { expect, test } from 'bun:test'
import { type AlertFiring, alertFiringsQuery, alertRulesQuery } from '@/integrations/alerts-api'
import { retryReads } from '@/shared/fail-read'
import { renderPage, wordsOf } from '@/shared/render-page'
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

test('without an alert yet it stands still, whatever on it asks for the organizations again', async () => {
  const html = await renderPage(<ActivityPage search={{}} />, {
    seed: (client) => {
      client.setQueryData(alertFiringsQuery().queryKey, [])
      client.setQueryData(alertRulesQuery().queryKey, [])
      retryReads(client)
    },
  })
  expect(wordsOf(html)).toContain('No rule is watching yet')
  expect(html).not.toContain('data-slot="skeleton"')
})
