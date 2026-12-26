import { expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import {
  scopeKey,
  WHISKERS_QUERY_KEY,
  whiskersLogListSchema,
  whiskersProjectsQuery,
  whiskersTraceListSchema,
} from '@/integrations/whiskers'
import { failReads } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { LogsExplorer } from './logs-explorer'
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

/** The page, the read its counts come from, and a row of its list. */
const COUNTED_PAGES: [string, ReactNode, string, string][] = [
  ['live logs', <LogsExplorer key="logs" search={{}} />, 'volume', 'connection refused'],
  ['traces', <TracesPage key="traces" search={{}} />, 'stats', 'GET /cart'],
]

test.each(COUNTED_PAGES)(
  '%s, only the counts are missing: the rows stay, and no zero stands in',
  async (_, page, counts, row) => {
    const html = await renderPage(page, {
      seed: (queryClient) => {
        failReads(queryClient, (key) => key.includes(counts))
        queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
        queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'logs', 'newest'], { initialData: LINES })
        queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'traces', scopeKey(undefined)], {
          initialData: { pages: [{ traces: TRACES, next: null }], pageParams: [null] },
        })
      },
    })
    expect(html).toContain(row)
    expect(html).toContain('The chart did not load.')
    expect(html.match(/Try again/g)).toHaveLength(1)
    expect(html).not.toMatch(/>0</)
  },
)

const NOTHING = { from: new Date(0), to: new Date(0), stepMs: 0 }
/** The page and its chart. */
const CHARTED_PAGES: [string, ReactNode, string][] = [
  ['live logs', <LogsExplorer key="logs" search={{}} />, 'Lines over time'],
  [
    'log patterns',
    <LogsExplorer key="patterns" search={{ view: 'patterns' }} />,
    'Lines over time',
  ],
  ['traces', <TracesPage key="traces" search={{}} />, 'Traces over time'],
]

test.each(CHARTED_PAGES)(
  '%s, while nobody knows what the scope covers: the chart keeps its place over the list',
  async (_, page, chart) => {
    const html = await renderPage(page, {
      search: '?org=acme',
      seed: (queryClient) => {
        queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'logs', 'volume'], {
          initialData: { ...NOTHING, buckets: [] },
        })
        queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'traces', 'stats'], {
          initialData: { ...NOTHING, count: 0, errors: 0, p50Ms: null, p95Ms: null, points: [] },
        })
      },
    })
    expect(html).toContain(`aria-label="${chart}`)
  },
)
