import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { insertProject } from '../src/mutations'
import { getTrace, getTraceContext, getTraceStats, getTraces } from '../src/queries'
import type { TracePage } from '../src/queries/telemetry/types'
import { ingestSpans, parseTraces, type SpanInput } from '../src/telemetry'

const PROJECT = '7'
const NOW = Date.now()
const MINUTE = 60_000

const span = (traceId: string, agoMs: number, patch: Partial<SpanInput> = {}): SpanInput => ({
  traceId,
  spanId: `${traceId}-${patch.name ?? 'root'}`,
  parentSpanId: null,
  service: 'web',
  name: 'root',
  startTime: new Date(NOW - agoMs),
  durationMs: 10,
  ...patch,
})
const child = (name: string, patch: Partial<SpanInput> = {}) => ({
  name,
  parentSpanId: 'root',
  ...patch,
})

const ids = async (page: Partial<TracePage> = {}) =>
  (await getTraces({ sort: 'recent', ...page })).map((trace) => trace.traceId)

/** Follows `before` to the end, as Load more does. */
async function idsPageByPage(page: Partial<TracePage>, limit: number): Promise<string[]> {
  const read: string[] = []
  while (true) {
    const next = await ids({ ...page, limit, before: read.at(-1) })
    read.push(...next)
    if (next.length < limit) return read
  }
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
})

describe('a page of traces', () => {
  const written = Array.from({ length: 11 }, (_, index) =>
    span(`t${index}`, Math.floor(index / 3) * MINUTE, { durationMs: (index % 4) * 100 }),
  )

  test('goes on where the last one ended, in either order, ties included', async () => {
    await ingestSpans(PROJECT, written)
    for (const sort of ['recent', 'slowest'] as const) {
      const all = await ids({ sort })
      expect(all).toHaveLength(11)
      expect(await idsPageByPage({ sort }, 4)).toEqual(all)
    }
    const slowest = await getTraces({ sort: 'slowest', limit: 1 })
    expect(slowest[0]?.durationMs).toBe(300)
  })

  test('goes on past a trace that has spans from long before the window too', async () => {
    const from = new Date(NOW - 60 * MINUTE)
    await ingestSpans(PROJECT, [
      span('newest', MINUTE),
      span('long', 5 * MINUTE),
      span('long', 180 * MINUTE, child('first')),
      span('older', 10 * MINUTE),
      span('oldest', 20 * MINUTE),
    ])
    for (const sort of ['recent', 'slowest'] as const) {
      const all = await ids({ sort, from })
      expect(all).toHaveLength(4)
      expect(await idsPageByPage({ sort, from }, 2)).toEqual(all)
    }
  })

  test('says the same of a trace that ran for hours, whichever page it is on', async () => {
    await ingestSpans(PROJECT, [
      span('newest', MINUTE),
      span('job', 120 * MINUTE, { durationMs: 119 * MINUTE }),
      span('job', 70 * MINUTE, child('halfway', { status: 'error' })),
      span('job', 2 * MINUTE, child('last')),
      span('newer', 90 * MINUTE),
      span('older', 130 * MINUTE),
    ])
    const all = await getTraces({ sort: 'recent' })
    expect(all.map((trace) => trace.traceId)).toEqual(['newest', 'newer', 'job', 'older'])
    expect(all[2]).toMatchObject({ rootName: 'root', spans: 3, errors: 1 })
    const [newest] = await getTraces({ sort: 'recent', limit: 1 })
    expect(newest).toEqual(all[0])
    for (const [index, trace] of all.entries()) {
      const next = await getTraces({ sort: 'recent', limit: 1, before: trace.traceId })
      expect(next).toEqual(all.slice(index + 1, index + 2))
    }
  })

  test('goes on from where a trace began in the projects it is read for', async () => {
    await insertProject({ id: '8', name: 'shop', publicKey: 's'.repeat(32) })
    await ingestSpans('8', [span('both', MINUTE + 500)])
    await ingestSpans(PROJECT, [
      span('both', MINUTE, child('api')),
      span('between', MINUTE + 200),
      span('older', 2 * MINUTE),
    ])
    const page = { projectIds: [PROJECT] }
    expect(await ids(page)).toEqual(['both', 'between', 'older'])
    expect(await idsPageByPage(page, 1)).toEqual(['both', 'between', 'older'])
  })

  test('is not lost to one span whose exporter sent an end no clock can show', async () => {
    const endless = { traceId: 'endless', spanId: 's1', startTimeUnixNano: `${NOW}000000` }
    await ingestSpans(PROJECT, [
      ...parseTraces({
        resourceSpans: [
          { scopeSpans: [{ spans: [{ ...endless, endTimeUnixNano: '9'.repeat(28) }] }] },
        ],
      }).rows,
      span('fine', MINUTE),
    ])
    expect(await ids()).toEqual(['endless', 'fine'])
    expect(await ids({ sort: 'slowest' })).toEqual(['fine', 'endless'])
    expect((await getTraceStats({}, 6)).count).toBe(2)
    expect(await getTraceContext('endless')).toMatchObject({ logs: 0, issues: 0 })
  })

  test('ends when the trace it should go on from has expired', async () => {
    await ingestSpans(PROJECT, written)
    expect(await ids({ before: 'expired' })).toEqual([])
    expect(await ids({ before: 'expired', sort: 'slowest' })).toEqual([])
  })
})

describe('a trace across the edge of the window', () => {
  const from = new Date(NOW - 60 * MINUTE)
  const to = new Date(NOW - 30 * MINUTE)

  test('is counted once, in the window it began in, with all of its spans', async () => {
    await ingestSpans(PROJECT, [
      span('across', 31 * MINUTE),
      span('across', 29 * MINUTE, child('late', { status: 'error' })),
    ])
    const [trace] = await getTraces({ sort: 'recent', from, to })
    expect(trace).toMatchObject({ traceId: 'across', spans: 2, errors: 1 })
    expect(await ids({ from: to })).toEqual([])
  })
})

describe('the figures over the list', () => {
  test('cover every trace in the window, not the page, and follow the same filters', async () => {
    await ingestSpans(
      PROJECT,
      Array.from({ length: 150 }, (_, index) =>
        span(`t${index}`, index * 1_000, {
          durationMs: index + 1,
          status: index < 5 ? 'error' : 'ok',
          service: index < 50 ? 'web' : 'worker',
        }),
      ),
    )
    expect(await ids()).toHaveLength(100)
    const stats = await getTraceStats({}, 6)
    expect(stats).toMatchObject({ count: 150, errors: 5, p50Ms: 75.5, slowestMs: 150 })
    expect(stats.p95Ms).toBeCloseTo(142.55, 6)
    expect(stats.points).toHaveLength(6)
    expect(stats.points.at(-1)).toMatchObject({ count: 150, errors: 5 })
    expect(stats.points[0]).toMatchObject({ count: 0, p95Ms: null })

    expect(await getTraceStats({ service: 'worker' }, 6)).toMatchObject({ count: 100, errors: 0 })
    expect(await getTraceStats({ hasErrors: true }, 6)).toMatchObject({ count: 5, slowestMs: 5 })
    expect(await getTraceStats({ minMs: 91 }, 6)).toMatchObject({ count: 60 })
    expect(await getTraceStats({ query: 'nothing here' }, 6)).toMatchObject({
      count: 0,
      p95Ms: null,
      slowestMs: null,
    })
  })

  test('an environment picks the traces that touched it, with every span they have', async () => {
    await ingestSpans(PROJECT, [
      span('live', MINUTE, { environment: 'production' }),
      span('live', MINUTE, child('elsewhere')),
      span('trial', MINUTE, { environment: 'staging' }),
    ])
    const traces = await getTraces({ sort: 'recent', environment: 'production' })
    expect(traces.map((trace) => [trace.traceId, trace.spans])).toEqual([['live', 2]])
  })

  test('with a service or an environment chosen, failed means failed there', async () => {
    const staging = { environment: 'staging' }
    await ingestSpans(PROJECT, [
      span('ours', MINUTE),
      span('ours', MINUTE, child('query', { service: 'worker', status: 'error', ...staging })),
      span('theirs', MINUTE, { status: 'error' }),
      span('theirs', MINUTE, child('query', { service: 'worker' })),
    ])
    const failed = { hasErrors: true }
    expect(await ids(failed)).toHaveLength(2)
    expect(await ids({ ...failed, service: 'worker' })).toEqual(['ours'])
    expect(await ids({ ...failed, service: 'web' })).toEqual(['theirs'])
    expect(await ids({ ...failed, ...staging })).toEqual(['ours'])
    expect(await getTraceStats({ service: 'worker' }, 6)).toMatchObject({ count: 2, errors: 1 })
  })
})

describe('one trace', () => {
  test('spans that start within the same millisecond keep their order and distance', async () => {
    const base = BigInt(NOW) * 1_000_000n
    const at = (nanos: bigint) => String(base + nanos)
    const sent = [
      { name: 'cache', spanId: 'c', parentSpanId: 'r', from: 450_000n, to: 700_000n },
      { name: 'request', spanId: 'r', from: 100_000n, to: 900_000n },
      { name: 'parse', spanId: 'p', parentSpanId: 'r', from: 250_000n, to: 300_000n },
    ]
    await ingestSpans(
      PROJECT,
      parseTraces({
        resourceSpans: [
          {
            scopeSpans: [
              {
                spans: sent.map(({ from, to, ...rest }) => ({
                  ...rest,
                  traceId: 'short',
                  startTimeUnixNano: at(from),
                  endTimeUnixNano: at(to),
                })),
              },
            ],
          },
        ],
      }).rows,
    )
    const spans = await getTrace('short')
    expect(spans.map((row) => [row.name, row.offsetMs, row.durationMs])).toEqual([
      ['request', 0, 0.8],
      ['parse', 0.15, 0.05],
      ['cache', 0.35, 0.25],
    ])
  })

  test('is found by its id in capitals too, and so is one stored in them before', async () => {
    await ingestSpans(PROJECT, [span('a1b2', MINUTE), span('C3D4', 2 * MINUTE)])
    for (const [asked, stored] of [['a1b2'], ['A1B2', 'a1b2'], ['C3D4']] as const) {
      expect(await ids({ query: asked })).toEqual([stored ?? asked])
      expect(await getTrace(asked)).toHaveLength(1)
      expect(await getTraceContext(asked)).toMatchObject({ spans: 1 })
    }
  })

  test('that never ends is read from its beginning, up to what a page can show', async () => {
    await ingestSpans(PROJECT, [span('endless', 20 * MINUTE)])
    await db.execute(sql`
      insert into span (project_id, trace_id, span_id, parent_span_id, service, name, start_time, duration_ms)
      select project_id, trace_id, 'tick-' || n, span_id, service, 'tick', start_time + n * interval '10 ms', 1
      from span, generate_series(1, 10500) n`)
    const spans = await getTrace('endless')
    expect(spans).toHaveLength(10_000)
    expect(spans[0]).toMatchObject({ name: 'root', offsetMs: 0 })
    expect(spans.at(-1)?.offsetMs).toBe(99_990)
    expect(await getTraceContext('endless')).toMatchObject({ spans: 10_501 })
  })

  test('and that breaks after that brings along what failed, which is what one opens it for', async () => {
    await ingestSpans(PROJECT, [span('import', 20 * MINUTE)])
    await db.execute(sql`
      insert into span (project_id, trace_id, span_id, parent_span_id, service, name, start_time, duration_ms, status)
      select project_id, trace_id, 'row-' || n, span_id, service, 'row', start_time + n * interval '10 ms', 1,
             case when n in (7, 10400) then 'error' else 'ok' end
      from span, generate_series(1, 10500) n`)
    const spans = await getTrace('import')
    expect(spans).toHaveLength(10_001)
    expect(spans.filter((row) => row.status === 'error').map((row) => row.spanId)).toEqual([
      'row-7',
      'row-10400',
    ])
    expect(spans.at(-1)).toMatchObject({ spanId: 'row-10400', offsetMs: 104_000 })
  })
})
