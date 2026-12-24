import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import type { Signal } from './lib'
import { SignalLink } from './signal-link'

const at = new Date('2026-12-24T12:00:00Z')

test.each<[Signal, string]>([
  [{ kind: 'event', at, issue: { id: '9f1c', title: 'Boom' } }, '/console/issues/9f1c'],
  [{ kind: 'log', at }, '/console/live-logs?scope=project%3A7'],
  [{ kind: 'trace', at }, '/console/traces?scope=project%3A7'],
])('what landed opens on the page that lists its kind: $kind', async (signal, address) => {
  const html = await renderPage(<SignalLink projectId="7" signal={signal} />)
  expect(html).toContain(`href="${address}"`)
})
