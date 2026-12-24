import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { insertProject } from '../src/mutations'
import { getLogs } from '../src/queries'
import { ingestLogs, type OtlpAttribute, parseLogs, parseTraces } from '../src/telemetry'
import { MAX_ATTRIBUTES_CHARS, MAX_NAME_CHARS } from '../src/telemetry/constants'

const MIB = 1024 * 1024
const text = (key: string, stringValue: string): OtlpAttribute => ({ key, value: { stringValue } })
const sizeOf = (value: unknown) => JSON.stringify(value).length

const lineFrom = (record: object, resource: OtlpAttribute[] = []) =>
  parseLogs({
    resourceLogs: [{ resource: { attributes: resource }, scopeLogs: [{ logRecords: [record] }] }],
  }).rows[0]
const spanFrom = (patch: object) =>
  parseTraces({
    resourceSpans: [{ scopeSpans: [{ spans: [{ traceId: 't', spanId: 's', ...patch }] }] }],
  }).rows[0]

describe('what one row may carry', () => {
  test('a response body logged whole is cut, and says so; who sent it stays', () => {
    const line = lineFrom(
      { attributes: [text('http.response.body', '<p>'.repeat(MIB)), text('user.id', 'u1')] },
      [text('service.version', '1.2.0')],
    )
    expect(sizeOf(line?.attributes)).toBeLessThan(MAX_ATTRIBUTES_CHARS + 200)
    expect(String(line?.attributes?.['http.response.body'])).toEndWith('p><p…')
    expect(line).toMatchObject({ version: '1.2.0', attributes: { 'service.version': '1.2.0' } })
  })

  test('thousands of attributes end where the row is full, a nested one counts whole', () => {
    const many = Array.from({ length: 5_000 }, (_, index) => text(`key.${index}`, 'v'.repeat(40)))
    expect(sizeOf(lineFrom({ attributes: many })?.attributes)).toBeLessThan(
      2 * MAX_ATTRIBUTES_CHARS,
    )
    const nested = { key: 'cart', value: { kvlistValue: { values: many } } }
    expect(sizeOf(lineFrom({ attributes: [nested] })?.attributes)).toBeLessThan(
      2 * MAX_ATTRIBUTES_CHARS,
    )
  })

  test('a long stack trace is kept to its last cause, but not one per event', () => {
    const stack = 'at frame (file.ts:1:1)\n'.repeat(2_000)
    const event = { name: 'exception', attributes: [text('exception.stacktrace', stack)] }
    const span = spanFrom({ events: Array.from({ length: 30 }, () => event) })
    expect(span?.events?.[0]?.attributes['exception.stacktrace']).toBe(stack)
    expect(span?.events).toHaveLength(30)
    expect(sizeOf(span?.events)).toBeLessThan(2 * MAX_ATTRIBUTES_CHARS)
  })

  test('a span named after its whole statement has a name a list can show', () => {
    const name = spanFrom({ name: `insert into cart values ${'(1, 2), '.repeat(MIB / 8)}` })?.name
    expect(name).toStartWith('insert into cart')
    expect(name).toHaveLength(MAX_NAME_CHARS + 1)
  })

  test('why it failed is kept, however much else the span carries', () => {
    const span = spanFrom({
      status: { code: 2, message: 'upstream timed out' },
      attributes: [text('http.request.body', 'x'.repeat(MIB))],
    })
    expect(span?.attributes).toMatchObject({ 'otel.status_description': 'upstream timed out' })
  })

  test('ids and levels no exporter means are left out, not stored by the megabyte', () => {
    const long = 'f'.repeat(MIB)
    expect(lineFrom({ traceId: long, spanId: 7 })).toMatchObject({ traceId: null, spanId: null })
    expect(lineFrom({ severityText: long })?.level.length).toBeLessThan(1_000)
    expect(spanFrom({ parentSpanId: long })?.parentSpanId).toBeNull()
  })

  test('a time of a hundred thousand digits is no time, and costs none', () => {
    const digits = '9'.repeat(300_000)
    const began = performance.now()
    const span = spanFrom({ startTimeUnixNano: digits, endTimeUnixNano: digits })
    expect(performance.now() - began).toBeLessThan(200)
    expect(span?.durationMs).toBe(0)
  })
})

describe('an export the database refuses halfway', () => {
  beforeEach(async () => {
    await emptyTestDatabase(db)
    await insertProject({ id: '7', name: 'web', publicKey: 'k'.repeat(32) })
  })

  test('leaves nothing behind, so the retry does not store its first lines twice', async () => {
    const line = { service: 'web', level: 'INFO', message: 'ok', timestamp: new Date() }
    const lines = Array.from({ length: 700 }, () => line)
    const refused = { ...line, severity: 2 ** 40 }
    await expect(ingestLogs('7', [...lines, refused])).rejects.toThrow()
    expect(await getLogs({ limit: 500 })).toEqual([])
    await ingestLogs('7', lines)
    expect(await getLogs({ limit: 500 })).toHaveLength(500)
  })
})
