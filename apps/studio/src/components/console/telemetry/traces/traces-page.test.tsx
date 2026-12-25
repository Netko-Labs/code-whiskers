import { expect, test } from 'bun:test'
import {
  scopeKey,
  WHISKERS_QUERY_KEY,
  whiskersProjectsQuery,
  whiskersTraceListSchema,
  whiskersTraceStatsSchema,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { TracesPage } from './traces-page'

const START = '2026-12-23T12:00:00Z'
const FIGURES = { count: 1, errors: 0, p50Ms: 120, p95Ms: 120 }
const FAILED_ELSEWHERE = whiskersTraceListSchema.parse([
  {
    traceId: 'c0ffee',
    rootName: 'GET /cart',
    rootService: 'cart',
    startedAt: START,
    durationMs: 120,
    spans: 3,
    errors: 2,
  },
])
const NONE_FAILED_THERE = whiskersTraceStatsSchema.parse({
  ...FIGURES,
  from: START,
  to: '2026-12-23T13:00:00Z',
  stepMs: 3_600_000,
  slowestMs: 120,
  points: [{ ...FIGURES, start: START }],
})

test('with a service picked, a trace that failed elsewhere does not contradict the totals', async () => {
  const html = await renderPage(<TracesPage search={{ service: 'tax' }} />, {
    seed: (queryClient) => {
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'traces', scopeKey(undefined)], {
        initialData: { pages: [{ traces: FAILED_ELSEWHERE, next: null }], pageParams: [null] },
      })
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'traces', 'stats'], {
        initialData: NONE_FAILED_THERE,
      })
    },
  })
  const text = html.replaceAll(/<[^>]+>/g, '')
  expect(text).toContain('2 failed')
  expect(text).toContain('None failed in this service')
  expect(text).toContain('120ms p50 of whole traces')
})
