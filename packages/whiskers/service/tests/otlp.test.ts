import { describe, expect, test } from 'bun:test'
import {
  attributesOf,
  durationMsOf,
  fromNanos,
  logLevelOf,
  parseLogs,
  parseTraces,
  severityOf,
  spanKindOf,
  statusOf,
} from '../src/telemetry'
import {
  MAX_CLOCK_LEAD_MS,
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

describe('small parsers', () => {
  test('severity numbers map to levels, text is the fallback', () => {
    expect(logLevelOf(9, undefined)).toBe('INFO')
    expect(logLevelOf(13, undefined)).toBe('WARN')
    expect(logLevelOf(undefined, 'warning')).toBe('WARN')
    expect(logLevelOf(undefined, undefined)).toBe('INFO')
  })

  test('a word without a number counts as the level it means, any other stays as sent', () => {
    const levels = ['critical', 'Err', 'emerg', 'NOTICE', 'verbose', ' audit '].map((word) =>
      logLevelOf(undefined, word),
    )
    expect(levels).toEqual(['FATAL', 'ERROR', 'FATAL', 'INFO', 'DEBUG', 'AUDIT'])
    expect(logLevelOf(9, 'critical')).toBe('INFO')
  })

  test('enums arrive as numbers or as names', () => {
    expect(statusOf(2)).toBe('error')
    expect(statusOf('STATUS_CODE_OK')).toBe('ok')
    expect(statusOf(undefined)).toBe('unset')
    expect(
      [2, 'SPAN_KIND_SERVER', 'SPAN_KIND_CONSUMER', 'nope', undefined].map(spanKindOf),
    ).toEqual([2, 2, 5, 0, 0])
    expect(
      [17, 'SEVERITY_NUMBER_ERROR', 'SEVERITY_NUMBER_WARN3', undefined].map(severityOf),
    ).toEqual([17, 17, 15, 0])
  })

  test('a span shorter than a millisecond keeps its duration', () => {
    expect(durationMsOf('1790000000000900000', '1790000000001300000')).toBe(0.4)
    expect(durationMsOf('1790000000000900000', undefined)).toBe(0)
    expect(durationMsOf('1790000000000900000', '1790000000000100000')).toBe(0)
  })

  test('a span nobody can have waited for has no duration: Postgres could not add it up', () => {
    expect(durationMsOf('1790000000000000000', '9'.repeat(28))).toBe(0)
    expect(durationMsOf('1', '1790000000000000000')).toBe(0)
    const twoDays = 2 * 24 * 60 * 60 * 1000
    expect(durationMsOf('1790000000000000000', `${1_790_000_000_000 + twoDays}000000`)).toBe(
      twoDays,
    )
  })

  test('a number no list has is unspecified: its column would refuse the whole batch', () => {
    expect([1e12, 9.5, -4, 25].map(severityOf)).toEqual([0, 0, 0, 0])
    expect([9e12, 2.5, -1, 6].map(spanKindOf)).toEqual([0, 0, 0, 0])
  })

  test('an id longer than a number holds keeps every digit', () => {
    const idOf = (intValue: string | number) =>
      attributesOf([{ key: 'user.id', value: { intValue } }])['user.id']
    expect(idOf('1234567890123456789')).toBe('1234567890123456789')
    expect(['42', 42, '-7'].map(idOf)).toEqual([42, 42, -7])
  })

  test('a time that is missing, zero, unreadable or far ahead is no time', () => {
    const now = new Date(1_790_000_000_000)
    const at = (ms: number) => fromNanos(`${ms}000000`, now)
    expect(at(now.getTime() - 5)?.getTime()).toBe(now.getTime() - 5)
    expect(at(now.getTime() + MAX_CLOCK_LEAD_MS)).not.toBeNull()
    expect(at(now.getTime() + MAX_CLOCK_LEAD_MS + 1)).toBeNull()
    for (const nanos of [undefined, '0', '-5', 'yesterday', '9'.repeat(40)])
      expect(fromNanos(nanos, now)).toBeNull()
  })
})
