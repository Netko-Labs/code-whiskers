import { describe, expect, test } from 'bun:test'
import { parseLogs, parseTraces } from '../src/telemetry'
import {
  MAX_ID_CHARS,
  MAX_IDENTITY_CHARS,
  MAX_RECORDS_PER_REQUEST,
} from '../src/telemetry/constants'
import type { OtlpLogRecord, OtlpResource, OtlpSpan, OtlpValue } from '../src/telemetry/types'

const resourceOf = (attributes: Record<string, string>): OtlpResource => ({
  attributes: Object.entries(attributes).map(([key, stringValue]) => ({
    key,
    value: { stringValue },
  })),
})
const resource = resourceOf({ 'service.name': 'checkout' })

const logsOf = (logRecords: OtlpLogRecord[], from = resource) =>
  parseLogs({ resourceLogs: [{ resource: from, scopeLogs: [{ logRecords }] }] })
const spansOf = (spans: OtlpSpan[], from = resource) =>
  parseTraces({ resourceSpans: [{ resource: from, scopeSpans: [{ spans }] }] })
const spanOf = (patch: Partial<OtlpSpan> = {}): OtlpSpan => ({
  traceId: 't1',
  spanId: 's1',
  ...patch,
})

describe('parseLogs', () => {
  test('one row per record, with the resource service and the record attributes', () => {
    const { rows, rejected, reason } = logsOf([
      {
        timeUnixNano: '1790000000123000000',
        severityNumber: 17,
        body: { stringValue: 'payment declined' },
        attributes: [{ key: 'order.id', value: { intValue: '42' } }],
        traceId: 'abc',
      },
    ])
    expect({ rejected, reason }).toEqual({ rejected: 0, reason: null })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      service: 'checkout',
      level: 'ERROR',
      message: 'payment declined',
      attributes: { 'order.id': 42 },
      traceId: 'abc',
    })
    expect(rows[0]?.timestamp.getTime()).toBe(1_790_000_000_123)
  })

  test('a structured body is kept as JSON rather than dropped', () => {
    const { rows } = logsOf(
      [{ body: { kvlistValue: { values: [{ key: 'a', value: { boolValue: true } }] } } }],
      {},
    )
    expect(rows[0]?.message).toBe('{"a":true}')
    expect(rows[0]?.service).toBe('unknown')
  })

  test('a line a logger colored for a terminal has the level and the words without the colors', () => {
    const { rows } = logsOf([
      {
        severityText: '\u001b[31merror\u001b[39m',
        body: { stringValue: '\u001b[1;31mcharge failed\u001b[0m for [31m] items' },
      },
    ])
    expect(rows[0]).toMatchObject({ level: 'ERROR', message: 'charge failed for [31m] items' })
  })

  test('an event keeps its name, and reads as it when that is all it says', () => {
    const { rows } = logsOf([
      { eventName: 'cart.emptied' },
      { attributes: [{ key: 'event.name', value: { stringValue: 'user.signup' } }] },
      { eventName: 'plan.changed', body: { stringValue: 'to pro' } },
    ])
    expect(rows.map((row) => [row.message, row.attributes?.['event.name']])).toEqual([
      ['cart.emptied', 'cart.emptied'],
      ['user.signup', 'user.signup'],
      ['to pro', 'plan.changed'],
    ])
  })

  test('a line that is nothing but its attributes has no message, not two quote marks', () => {
    const [line] = logsOf([
      { attributes: [{ key: 'order.id', value: { stringValue: 'ord_1' } }] },
    ]).rows
    expect(line).toMatchObject({ message: '', attributes: { 'order.id': 'ord_1' } })
  })

  test('a line with no time of its own takes the time it was observed', () => {
    const { rows } = logsOf([{ timeUnixNano: '0', observedTimeUnixNano: '1790000000123000000' }])
    expect(rows[0]?.timestamp.getTime()).toBe(1_790_000_000_123)
  })

  test('a line from the future takes the time it came in, so it cannot lead the list for good', () => {
    const before = Date.now()
    const [line] = logsOf([{ timeUnixNano: `${before + 86_400_000}000000` }]).rows
    expect(line?.timestamp.getTime()).toBeWithin(before, Date.now() + 1)
  })

  test('lines past the cap are counted, not silently lost', () => {
    const { rows, rejected, reason } = logsOf(
      Array.from({ length: MAX_RECORDS_PER_REQUEST + 3 }, () => ({ body: { stringValue: 'x' } })),
    )
    expect(rows).toHaveLength(MAX_RECORDS_PER_REQUEST)
    expect(rejected).toBe(3)
    expect(reason).toStartWith('3 log records over the 10,000 one request may carry')
  })
})

describe('what a service says about itself', () => {
  const about = resourceOf({
    'service.name': 'checkout',
    'service.version': '1.4.2',
    'deployment.environment': 'staging',
    team: 'payments',
    'host.name': 'ip-10-0-0-1',
  })
  const identity = {
    'service.version': '1.4.2',
    'deployment.environment.name': 'staging',
    'service.owner': 'payments',
  }

  const columns = { version: '1.4.2', environment: 'staging', owner: 'payments' }

  test('version, environment and owner reach every line and span; the rest stays out', () => {
    for (const row of [logsOf([{}], about).rows[0], spansOf([spanOf()], about).rows[0]]) {
      expect(row?.attributes).toEqual(identity)
      expect(row).toMatchObject(columns)
    }
    expect(logsOf([{}]).rows[0]).toMatchObject({ version: null, environment: null, owner: null })
  })

  test("a line's own attribute wins over its resource, in both places", () => {
    const own = { key: 'service.version', value: { stringValue: '2.0.0' } }
    const [row] = logsOf([{ attributes: [own] }], about).rows
    expect(row?.attributes).toEqual({ ...identity, 'service.version': '2.0.0' })
    expect(row).toMatchObject({ ...columns, version: '2.0.0' })
  })

  test('it is one short text, wherever it was sent and whatever it was', () => {
    const long = `${'e'.repeat(MAX_IDENTITY_CHARS - 1)}\u{1f600}`
    const cut = `${'e'.repeat(MAX_IDENTITY_CHARS - 1)}\ufffd`
    const sent = resourceOf({ 'service.name': long, 'deployment.environment.name': long })
    expect(logsOf([{}], sent).rows[0]).toMatchObject({
      service: cut,
      environment: cut,
      attributes: { 'deployment.environment.name': cut },
    })
    const environmentOf = (value: OtlpValue) =>
      logsOf([{ attributes: [{ key: 'deployment.environment.name', value }] }]).rows[0]?.environment
    expect(environmentOf({ stringValue: ` ${long}` })).toBe(cut)
    expect(environmentOf({ arrayValue: { values: [{ stringValue: 'eu' }] } })).toBeNull()
    expect(environmentOf({ intValue: '2' })).toBe('2')
  })
})

describe('parseTraces', () => {
  test('duration comes from start and end; a span without ids is refused and counted', () => {
    const { rows, rejected, reason } = spansOf([
      spanOf({
        name: 'POST /pay',
        startTimeUnixNano: '1790000000000000000',
        endTimeUnixNano: '1790000000250000000',
        status: { code: 'STATUS_CODE_ERROR' },
      }),
      { name: 'no ids' },
      spanOf({ traceId: 'a'.repeat(MAX_ID_CHARS + 1), name: 'an id no index holds' }),
    ])
    expect(rejected).toBe(2)
    expect(reason).toBe('2 spans without a valid trace id and span id')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      name: 'POST /pay',
      durationMs: 250,
      status: 'error',
      service: 'checkout',
    })
  })

  test('an id is the same one in capitals, and one of zeros is none', () => {
    const traceId = '5b8efff798038103d269b633813fc60c'
    const { rows, rejected } = spansOf([
      spanOf({
        traceId: traceId.toUpperCase(),
        spanId: 'EEE19B7EC3C1B174',
        parentSpanId: '0'.repeat(16),
      }),
      spanOf({ traceId, spanId: 'b7ad6b7169203331', parentSpanId: 'EEE19B7EC3C1B174' }),
      spanOf({ traceId: '0'.repeat(32) }),
    ])
    expect(rejected).toBe(1)
    expect(rows.map((row) => [row.traceId, row.spanId, row.parentSpanId])).toEqual([
      [traceId, 'eee19b7ec3c1b174', null],
      [traceId, 'b7ad6b7169203331', 'eee19b7ec3c1b174'],
    ])
    const lines = logsOf([
      { traceId: traceId.toUpperCase(), spanId: 'EEE19B7EC3C1B174' },
      { traceId: '0'.repeat(32), spanId: '0'.repeat(16) },
    ])
    expect(lines.rows.map((row) => [row.traceId, row.spanId])).toEqual([
      [traceId, 'eee19b7ec3c1b174'],
      [null, null],
    ])
  })

  test('span events and the status message are kept for the span panel', () => {
    const [row] = spansOf([
      spanOf({
        startTimeUnixNano: '1790000000000000000',
        endTimeUnixNano: '1790000000100000000',
        status: { code: 2, message: 'card declined' },
        events: [
          {
            name: 'exception',
            timeUnixNano: '1790000000050000000',
            attributes: [{ key: 'exception.type', value: { stringValue: 'Declined' } }],
          },
        ],
      }),
    ]).rows
    expect(row?.attributes).toEqual({ 'otel.status_description': 'card declined' })
    expect(row?.events).toEqual([
      {
        name: 'exception',
        timestamp: new Date(1_790_000_000_050).toISOString(),
        attributes: { 'exception.type': 'Declined' },
      },
    ])
  })
})
