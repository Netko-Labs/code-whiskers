import { describe, expect, test } from 'bun:test'
import { gzipSync } from 'node:zlib'
import { fakeService } from './support/service'

const KEY = 'k'.repeat(32)
const stored: { signal: string; rows: number }[] = []
const database = { isAway: false }

const store = (signal: string) => async (_projectId: string, rows: unknown[]) => {
  if (database.isAway) throw new Error('insert into "span" failed: connection closed')
  stored.push({ signal, rows: rows.length })
  return rows.length
}
await fakeService({
  projectForKey: async (key: string | undefined) => (key === KEY ? { id: '7' } : undefined),
  ingestLogs: store('logs'),
  ingestSpans: store('spans'),
})

// The whole app: an answer in its own error hook would win over the one these routes give.
const { app } = await import('../src')

const post = (path: string, body: BodyInit, headers: Record<string, string> = {}) =>
  app.handle(
    new Request(`http://whiskers.test/otlp/v1${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}`, ...headers },
      body,
    }),
  )

const SPAN = { traceId: 't1', spanId: 's1', name: 'GET /' }
const traces = (...spans: object[]) =>
  JSON.stringify({ resourceSpans: [{ scopeSpans: [{ spans }] }] })

describe('POST /otlp/v1/*', () => {
  test('a batch stored whole answers without a partial success', async () => {
    const response = await post('/traces', traces(SPAN))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({})
    expect(stored.at(-1)).toEqual({ signal: 'spans', rows: 1 })
  })

  test('what is left out is reported to the exporter, with the reason', async () => {
    const response = await post('/traces', traces(SPAN, { name: 'no ids' }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      partialSuccess: {
        rejectedSpans: 1,
        errorMessage: '1 span without a valid trace id and span id',
      },
    })
  })

  test('log records past the cap come back as rejected', async () => {
    const logRecords = Array.from({ length: 10_002 }, () => ({}))
    const response = await post(
      '/logs',
      JSON.stringify({ resourceLogs: [{ scopeLogs: [{ logRecords }] }] }),
    )
    const answer = (await response.json()) as { partialSuccess: Record<string, unknown> }
    expect(answer.partialSuccess.rejectedLogRecords).toBe(2)
    expect(stored.at(-1)).toEqual({ signal: 'logs', rows: 10_000 })
  })

  test('a small gzip that unpacks past the limit is refused, not unpacked', async () => {
    const before = stored.length
    const bomb = gzipSync(new Uint8Array(21 * 1024 * 1024))
    expect(bomb.byteLength).toBeLessThan(64 * 1024)
    const response = await post('/logs', bomb, { 'content-encoding': 'gzip' })
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({
      error: "body over 5 MiB sent or 20 MiB decoded; lower the exporter's batch size",
    })
    expect(stored).toHaveLength(before)
  })

  test('an export of more objects than twenty megabytes of records hold is refused', async () => {
    const before = stored.length
    const itself = 1
    const exportOf = (values: number) =>
      post('/logs', `{"resourceLogs":[${Array(values - itself - 1).fill('{}')}]}`)
    expect((await exportOf(1_000_000)).status).toBe(200)
    const refused = await exportOf(1_000_001)
    expect(refused.status).toBe(413)
    expect(await refused.json()).toEqual({
      error: "body of more than 1,000,000 objects and lists; lower the exporter's batch size",
    })
    expect(stored).toHaveLength(before + 1)
  })

  test('gzip within the limit is read', async () => {
    const response = await post('/traces', gzipSync(traces(SPAN)), { 'content-encoding': 'gzip' })
    expect(response.status).toBe(200)
  })

  test('while the database is away a batch is to be sent again, not dropped', async () => {
    database.isAway = true
    const response = await post('/traces', traces(SPAN))
    database.isAway = false
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({
      error: 'the export could not be stored, send it again',
    })
  })

  test('protobuf, a wrong key and a body that is not an object are refused with a reason', async () => {
    const protobuf = await post('/logs', 'x', { 'content-type': 'application/x-protobuf' })
    expect(protobuf.status).toBe(415)
    const { error } = (await protobuf.json()) as { error: string }
    expect(error).toContain('Collector')
    expect(error).toContain('OTEL_LOGS_EXPORTER set to otlp_json_http')
    expect((await post('/logs', '{}', { authorization: 'Bearer nope' })).status).toBe(401)
    for (const body of ['null', '[]', '{nope', '{"resourceLogs":{}}', '{"resourceLogs":[null]}']) {
      const refused = await post('/logs', body)
      expect(refused.status).toBe(400)
      expect(await refused.json()).toEqual({ error: 'body is not an OTLP export of logs in JSON' })
    }
  })

  test('metrics are turned away with the setting that stops them', async () => {
    const before = stored.length
    const refused = await post('/metrics', '{"resourceMetrics":[]}')
    expect(refused.status).toBe(404)
    expect(await refused.json()).toEqual({
      error: expect.stringContaining('set OTEL_METRICS_EXPORTER=none'),
    })
    expect(stored).toHaveLength(before)
  })
})
