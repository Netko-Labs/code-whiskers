import { expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import { renderPage } from '@/shared/render-page'
import { ruleRow } from '../../shared/console-fixtures'
import { RuleRow } from './rule-row'

test('a rule is one row to the arrow keys, its switch beside the link and under the filter bar', async () => {
  const html = await renderPage(
    <RuleRow
      entry={{ rule: ruleRow(), names: { projects: [], destinations: ['#alerts'] } }}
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
        entry={{ rule: ruleRow({ state }), names: { projects: [], destinations: [] } }}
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
      entry={{ rule: ruleRow({ state: 'waiting' }), names: { projects: [], destinations: [] } }}
      isOwnerShown={false}
      onMutedChange={() => {}}
    />,
  )
  expect(html).toContain('Waiting for a destination')
  expect(html).toContain('aria-checked="true"')
})

test('a name that runs right to left keeps its marks beside its organization', async () => {
  const html = await renderPage(
    <RuleRow
      entry={{ rule: ruleRow({ name: 'שגיאות!' }), names: { projects: [], destinations: [] } }}
      isOwnerShown
      onMutedChange={() => {}}
    />,
  )
  const isolated = html.replaceAll(/<(?!\/?bdi>)[^>]+>/g, '')
  expect(isolated).toContain('<bdi>שגיאות!</bdi>\u00a0· acme')
})

test('a name without spaces wraps within the rule row', async () => {
  const name = 'a'.repeat(80)
  const html = await renderPage(
    <RuleRow
      entry={{ rule: ruleRow({ name }), names: { projects: [], destinations: [] } }}
      isOwnerShown
      onMutedChange={() => {}}
    />,
  )
  expect(html).toMatch(new RegExp(`<span class="[^"]*wrap-anywhere[^"]*"><bdi>${name}</bdi>`))
})
