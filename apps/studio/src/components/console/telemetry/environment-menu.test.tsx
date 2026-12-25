import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import {
  WHISKERS_QUERY_KEY,
  whiskersLatestTelemetryQuery,
  whiskersProjectsQuery,
  whiskersServiceListSchema,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { LogsExplorer } from './logs-explorer'
import { ServicesPage } from './services'
import { TracesPage } from './traces'

const PAGES: [string, ReactNode][] = [
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
]
const cart = {
  service: 'cart',
  logs: 5,
  logErrors: 0,
  spans: 3,
  spanErrors: 0,
  p50Ms: 40,
  p95Ms: 40,
  lastSeen: new Date(),
}

const render = (page: ReactNode, environments: string[]) =>
  renderPage(page, {
    seed: (queryClient) => {
      const now = new Date()
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
      queryClient.setQueryData(whiskersLatestTelemetryQuery(undefined).queryKey, {
        lastLogAt: now,
        lastSpanAt: now,
      })
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'services'], {
        initialData: whiskersServiceListSchema.parse([{ ...cart, environments }]),
      })
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'services', 'stats'], {
        initialData: { from: now, to: now, stepMs: 0, services: [] },
      })
    },
  })

describe('a telemetry page can be read one environment at a time', () => {
  test.each(PAGES)('%s, once an exporter names one', async (_, page) => {
    expect(await render(page, ['production', 'staging'])).toContain('>Environment<')
    expect(await render(page, [])).not.toContain('>Environment<')
  })
})
