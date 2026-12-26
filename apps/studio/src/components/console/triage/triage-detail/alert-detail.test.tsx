import { expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import { renderPage, wordsOf } from '@/shared/render-page'
import { AT, itemsOf, recordsOf, ruleRow, seedConsole } from '../../shared/console-fixtures'
import { UNSCOPED } from '../../shared/console-scope'
import { entriesOf, type TriageEntry } from '../lib'
import { AlertDetail } from './alert-detail'

function pane(state: AlertRule['state']) {
  const rule = ruleRow({ state })
  const [entry] = entriesOf(itemsOf({ rules: [rule] }), recordsOf(), UNSCOPED, AT) as [TriageEntry]
  return renderPage(<AlertDetail entry={entry} rule={rule} />, { seed: seedConsole })
}

test('once a teammate muted it, it says so and has nothing left to press', async () => {
  const [firing, muted] = [await pane('firing'), await pane('muted')]
  expect(firing).toContain('aria-keyshortcuts="e"')
  expect(wordsOf(firing)).not.toContain('Muted')
  expect(muted).not.toContain('aria-keyshortcuts="e"')
  expect(wordsOf(muted)).toContain('Muted')
  expect(muted).toContain('href="/console/alerts/rule-1"')
})
