import { expect, test } from 'bun:test'
import { organizationsQuery, triageActivityQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { patternRow, pullRow, seedConsole } from '../shared/console-fixtures'
import { TriageView } from './triage-view'

const subject = { scope: 'acme/web', itemKind: 'review', itemRef: '#7' } as const

async function pane(sel: string, failed: boolean) {
  let enabled: unknown
  const html = await renderPage(<TriageView bucket="inbox" search={{ sel }} />, {
    seed(client) {
      seedConsole(client, { pulls: [pullRow()], patterns: [patternRow({ hourly: [0, 14] })] })
      if (failed) failRead(client, organizationsQuery().queryKey)
      const activity = triageActivityQuery(subject)
      client.getQueryCache().subscribe(({ query }) => {
        if (query === client.getQueryCache().find(activity)) {
          enabled = Reflect.get(query.options, 'enabled')
        }
      })
    },
  })
  return { html, enabled }
}

test('review decisions keep their place while membership is asked, and nothing takes them', async () => {
  const { html } = await pane('acme/web#7', false)
  const [before = '', pending = ''] = html.split('<div inert=""')
  expect(before).not.toMatch(/aria-keyshortcuts="[eis]"/)
  expect(pending.match(/aria-keyshortcuts="[eis]"/g)).toHaveLength(3)
  expect(html).not.toContain('Your organizations did not load.')
})

test('without membership there are none, and one retry', async () => {
  const { html } = await pane('acme/web#7', true)
  expect(html).not.toMatch(/aria-keyshortcuts="[eis]"/)
  expect(html).toContain('aria-keyshortcuts="Enter"')
  expect(html).toContain('Your organizations did not load.')
  expect(html.match(/Try again/g)).toHaveLength(1)
})

test('review activity waits for membership', async () => {
  expect((await pane('acme/web#7', true)).enabled).toBe(false)
})

test('a log pattern needs no organization', async () => {
  const { html } = await pane('project:1/log:feedface01', true)
  expect(html).toContain('aria-keyshortcuts="e"')
  expect(html).not.toContain('Your organizations did not load.')
})

test('the open review has no decision buttons or keys outside its organization', async () => {
  const html = await renderPage(<TriageView bucket="inbox" search={{ sel: 'acme/web#7' }} />, {
    seed: (client) => {
      seedConsole(client, { pulls: [pullRow()] })
      client.setQueryData(organizationsQuery().queryKey, [])
    },
  })
  expect(proseOf(html)).toContain('acme is not one of yours here')
  expect(html).not.toMatch(/aria-keyshortcuts="[eis]"/)
  expect(html).toContain('aria-keyshortcuts="Enter"')
})
