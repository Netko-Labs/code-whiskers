import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import {
  scopeKey,
  WHISKERS_QUERY_KEY,
  whiskersLatestTelemetryQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { LogsExplorer } from './logs-explorer'
import { ServicesPage } from './services'
import { DAY_MS } from './shared/telemetry-time'
import { TracesPage } from './traces'

const PAGES: [string, ReactNode][] = [
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
]
const FILTERED_PAGES: [string, ReactNode, string][] = [
  [
    'live logs',
    <LogsExplorer key="logs" search={{ q: 'timeout' }} />,
    'No line in the last hour matches “timeout”.',
  ],
  [
    'traces',
    <TracesPage key="traces" search={{ errors: true, q: 'cart' }} />,
    'No trace in the last 24 hours fits these filters and matches “cart”.',
  ],
  [
    'services',
    <ServicesPage key="services" search={{ environment: 'staging' }} />,
    'No service in the last 24 hours fits these filters.',
  ],
]
const SETUP = 'OTEL_EXPORTER_OTLP_ENDPOINT'

/** Every list comes back empty; `lastAt` is when the instance's one project last sent anything. */
const render = (page: ReactNode, lastAt: Date | null) =>
  renderPage(page, {
    seed: (queryClient) => {
      const project = { id: '7', name: 'checkout-api', keys: [{ publicKey: 'k', isEnabled: true }] }
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [project as never])
      queryClient.setQueryData(whiskersLatestTelemetryQuery(undefined).queryKey, {
        lastLogAt: lastAt,
        lastSpanAt: lastAt,
      })
      for (const [key, initialData] of [
        [['logs', 'newest'], []],
        [
          ['traces', scopeKey(undefined)],
          { pages: [{ traces: [], next: null }], pageParams: [null] },
        ],
        [['services', 'stats'], { from: new Date(0), to: new Date(0), stepMs: 0, services: [] }],
      ] as const) {
        queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, ...key], { initialData })
      }
    },
  })

describe('a telemetry page with nothing to show', () => {
  test.each([...PAGES, ...FILTERED_PAGES])(
    '%s, never sent anything: setup, and no control that does nothing',
    async (...[, page]) => {
      const html = await render(page, null)
      expect(html).toContain(SETUP)
      expect(html).not.toContain('role="toolbar"')
    },
  )

  test.each(PAGES)('%s, quiet for three days: a longer window, never setup', async (_, page) => {
    const html = await render(page, new Date(Date.now() - 3 * DAY_MS))
    expect(html).toContain('3d ago')
    expect(html).toContain('Show the last 7 days')
    expect(html).toContain('role="toolbar"')
    expect(html).not.toContain(SETUP)
  })

  test.each(FILTERED_PAGES)(
    '%s, nothing found: what was asked for, and a way to clear it',
    async (_, page, says) => {
      const html = await render(page, new Date())
      expect(html).toContain(says)
      expect(html).toMatch(/>Clear (filters|search)</)
      expect(html).not.toContain(SETUP)
    },
  )
})
