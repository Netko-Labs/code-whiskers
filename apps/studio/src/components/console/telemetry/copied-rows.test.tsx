import { expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import {
  WHISKERS_QUERY_KEY,
  whiskersLogListSchema,
  whiskersLogPatternListSchema,
  whiskersSpanListSchema,
  whiskersTraceQuery,
} from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { LogsExplorer } from './logs-explorer'
import { TraceDetailPage } from './trace-detail'

const AT = '2026-12-23T12:00:00Z'
const SPANS = whiskersSpanListSchema.parse([
  {
    spanId: 'a1',
    parentSpanId: null,
    service: 'cart',
    name: 'GET /cart',
    status: 'ok',
    startTime: AT,
    durationMs: 120,
  },
])
/** One by a span of the trace, which makes a button of its row there, and one by none. */
const LINES = whiskersLogListSchema.parse(
  ['a1', null].map((spanId, id) => ({
    id,
    projectId: '7',
    service: 'cart',
    level: 'error',
    message: `refused ${id}`,
    traceId: 'c0ffee',
    spanId,
    timestamp: AT,
  })),
)
const PATTERNS = whiskersLogPatternListSchema.parse(
  ['refused <n>', 'retrying'].map((pattern) => ({
    hash: pattern,
    projectId: '7',
    service: 'cart',
    pattern,
    count: 2,
    hourly: [0, 2],
    firstSeen: AT,
    lastSeen: AT,
    samples: [],
  })),
)

/** The lists that hand their copying to `copyRows`, and what a row of each is. */
const LISTS: [string, ReactNode, string][] = [
  ['log lines', <LogsExplorer key="lines" search={{}} />, '[role="listitem"]'],
  [
    'log patterns',
    <LogsExplorer key="patterns" search={{ view: 'patterns' }} />,
    '[role="listitem"]',
  ],
  ['lines of a trace', <TraceDetailPage key="trace" traceId="c0ffee" spanId={undefined} />, 'li'],
]

/** What each row says, and how much of that is in the cells of its first element. */
async function rowsOf(page: ReactNode, row: string) {
  const html = await renderPage(page, {
    seed: (queryClient) => {
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'logs', 'newest'], { initialData: LINES })
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'log-patterns', 'explorer'], {
        initialData: PATTERNS,
      })
      queryClient.setQueryData(whiskersTraceQuery('c0ffee').queryKey, SPANS)
    },
  })
  const rows: Record<'words' | 'cells', string>[] = []
  const addTo = (part: 'words' | 'cells') => (chunk: { text: string }) => {
    const last = rows.at(-1)
    if (last) last[part] += chunk.text
  }
  new HTMLRewriter()
    .on(row, { element: () => void rows.push({ words: '', cells: '' }), text: addTo('words') })
    .on(`${row} > :first-child > *`, { text: addTo('cells') })
    .transform(html)
  return rows
}

test.each(LISTS)(
  '%s: every word of a row is in the cells that a copy takes',
  async (_, page, row) => {
    const rows = await rowsOf(page, row)
    expect(rows).toHaveLength(2)
    for (const { words, cells } of rows) {
      expect(words).not.toBe('')
      expect(cells).toBe(words)
    }
  },
)
