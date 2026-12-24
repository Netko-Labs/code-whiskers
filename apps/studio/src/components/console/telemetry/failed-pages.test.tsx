import { describe, expect, test } from 'bun:test'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  scopeKey,
  WHISKERS_QUERY_KEY,
  whiskersLogListSchema,
  whiskersProjectsQuery,
  whiskersTraceListSchema,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { LogsExplorer } from './logs-explorer'
import { ServicesPage } from './services'
import { TraceDetailPage } from './trace-detail'
import { TracesPage } from './traces'

const AT = '2026-12-23T12:00:00Z'
const LINES = whiskersLogListSchema.parse([
  {
    id: 1,
    projectId: '7',
    service: 'cart',
    level: 'error',
    message: 'connection refused',
    traceId: null,
    spanId: null,
    timestamp: AT,
  },
])
const TRACES = whiskersTraceListSchema.parse([
  {
    traceId: 'c0ffee',
    rootName: 'GET /cart',
    rootService: 'cart',
    startedAt: AT,
    durationMs: 120,
    spans: 3,
    errors: 1,
  },
])

const PAGES: [string, ReactNode][] = [
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['log patterns', <LogsExplorer key="patterns" search={{ view: 'patterns' }} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
  ['one trace', <TraceDetailPage key="trace" traceId="c0ffee" spanId={undefined} />],
]
/** The page, the read its counts come from, and a row of its list. */
const COUNTED_PAGES: [string, ReactNode, string, string][] = [
  ['live logs', <LogsExplorer key="logs" search={{}} />, 'volume', 'connection refused'],
  ['traces', <TracesPage key="traces" search={{}} />, 'stats', 'GET /cart'],
]

/** Whatever a page asks for that `isDown` names comes back as an error. */
function failReads(queryClient: QueryClient, isDown: (key: QueryKey) => boolean) {
  queryClient.setDefaultOptions({ queries: { retryOnMount: false } })
  queryClient.getQueryCache().subscribe(({ type, query }) => {
    if (type === 'added' && isDown(query.queryKey)) {
      query.setState({ status: 'error', error: new Error('no answer') })
    }
  })
}

const retriesIn = (html: string) => html.match(/Try again/g)?.length ?? 0

describe('a telemetry page whose reads fail', () => {
  test.each(PAGES)('%s, nothing answers: said once, with one way to ask again', async (_, page) => {
    const html = await renderPage(page, {
      seed: (queryClient) => failReads(queryClient, () => true),
    })
    expect(html).toContain('This did not load')
    expect(retriesIn(html)).toBe(1)
    expect(html).not.toContain('OTEL_EXPORTER_OTLP_ENDPOINT')
    expect(html).not.toMatch(/>0</)
  })

  test.each(COUNTED_PAGES)(
    '%s, only the counts are missing: the rows stay, and no zero stands in',
    async (_, page, counts, row) => {
      const html = await renderPage(page, {
        seed: (queryClient) => {
          failReads(queryClient, (key) => key.includes(counts))
          queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
          queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'logs', 'newest'], {
            initialData: LINES,
          })
          queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'traces', scopeKey(undefined)], {
            initialData: { pages: [{ traces: TRACES, next: null }], pageParams: [null] },
          })
        },
      })
      expect(html).toContain(row)
      expect(html).toContain('The chart did not load.')
      expect(retriesIn(html)).toBe(1)
      expect(html).not.toMatch(/>0</)
    },
  )
})
