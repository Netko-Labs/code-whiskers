import { MAX_SPAN_EVENTS, type SpanEvent } from '@code-whiskers/whiskers-domain'
import { plural } from '../shared/words'
import {
  anyValue,
  attributesOf,
  cutText,
  fitted,
  identityColumns,
  identityOf,
  identityText,
  serviceOf,
} from './attributes'
import {
  EVENT_NAME_ATTRIBUTE,
  LEVEL_WORDS,
  MAX_ATTRIBUTES_CHARS,
  MAX_CLOCK_LEAD_MS,
  MAX_ID_CHARS,
  MAX_MESSAGE_CHARS,
  MAX_NAME_CHARS,
  MAX_RECORDS_PER_REQUEST,
  MAX_SEVERITY,
  MAX_SPAN_MS,
  SEVERITY_LEVELS,
  SPAN_KINDS,
} from './constants'
import type {
  LogLineInput,
  OtlpLogs,
  OtlpSpan,
  OtlpTraces,
  OtlpValue,
  ParsedBatch,
  SpanInput,
} from './types'

const NANOS_PER_MS = 1_000_000
const NANOS = /^[1-9]\d{0,19}$/
const HEX = /^[0-9a-f]+$/i
const ZEROS = /^0+$/

/**
 * OTLP carries nanoseconds as the decimal text of a 64-bit integer; zero means the exporter did not
 * know. Reading a number takes the square of its length, so one of any length is not even tried.
 */
function nanosOf(value: string | undefined): bigint | null {
  return value && NANOS.test(value) ? BigInt(value) : null
}

/** Null when it is not known, and when the sender's clock cannot be right. */
export function fromNanos(nanos: string | undefined, now = new Date()): Date | null {
  const ms = Number((nanosOf(nanos) ?? 0n) / BigInt(NANOS_PER_MS))
  return ms > 0 && ms <= now.getTime() + MAX_CLOCK_LEAD_MS ? new Date(ms) : null
}

/** What a Date drops past its millisecond, for spans that start within the same one. */
function microsOf(nanos: string | undefined): number {
  return Number(((nanosOf(nanos) ?? 0n) / 1_000n) % 1_000n)
}

/** Subtracted before rounding: a Date only holds milliseconds and most spans are shorter. */
export function durationMsOf(start: string | undefined, end: string | undefined): number {
  const from = nanosOf(start)
  const to = nanosOf(end)
  if (from === null || to === null) return 0
  const length = Number(to - from) / NANOS_PER_MS
  return length > 0 && length <= MAX_SPAN_MS ? length : 0
}

/** Zero, OTLP's "unspecified", for a number outside the enum: the column may refuse the batch. */
function enumNumber(value: number, last: number): number {
  return Number.isInteger(value) && value > 0 && value <= last ? value : 0
}

/** `17`, or `SEVERITY_NUMBER_ERROR` and `SEVERITY_NUMBER_ERROR2` from exporters that send names. */
export function severityOf(value: number | string | undefined): number {
  if (typeof value === 'number') return enumNumber(value, MAX_SEVERITY)
  const [, level, step] = value?.match(/^SEVERITY_NUMBER_([A-Z]+)([234])?$/) ?? []
  const band = SEVERITY_LEVELS.find((candidate) => candidate.level === level)
  return band ? band.upTo - 4 + Number(step ?? 1) : 0
}

export function logLevelOf(severity: number | undefined, severityText: string | undefined): string {
  if (severity) {
    const match = SEVERITY_LEVELS.find((band) => severity <= band.upTo)
    if (match) return match.level
  }
  const word = Bun.stripANSI(identityText(severityText) ?? '').toUpperCase() || 'INFO'
  return LEVEL_WORDS[word] ?? word
}

/** Numeric (1, 2) in some exporters, the enum name in others. */
export function statusOf(code: number | string | undefined): 'unset' | 'ok' | 'error' {
  if (code === 2 || code === 'STATUS_CODE_ERROR') return 'error'
  if (code === 1 || code === 'STATUS_CODE_OK') return 'ok'
  return 'unset'
}

export function spanKindOf(kind: number | string | undefined): number {
  if (typeof kind === 'number') return enumNumber(kind, SPAN_KINDS.length - 1)
  return Math.max(0, SPAN_KINDS.indexOf(kind?.replace(/^SPAN_KIND_/, '') ?? ''))
}

function overCapReason(count: number, noun: string): string {
  const cap = MAX_RECORDS_PER_REQUEST.toLocaleString('en')
  return `${plural(count, noun)} over the ${cap} one request may carry; lower the exporter's batch size`
}

/** An event may be nothing but its name. */
function messageOf(body: OtlpValue | undefined, eventName: unknown): string {
  const value = anyValue(body) ?? eventName
  const text = typeof value === 'string' ? Bun.stripANSI(value) : JSON.stringify(value ?? '')
  return cutText(text, MAX_MESSAGE_CHARS)
}

/** OTLP takes hex in either case for the same id, and one of zeros for none. */
function idOf(id: unknown): string | null {
  if (typeof id !== 'string' || !id || id.length > MAX_ID_CHARS || ZEROS.test(id)) return null
  return HEX.test(id) ? id.toLowerCase() : id
}

export function parseLogs(payload: OtlpLogs, now = new Date()): ParsedBatch<LogLineInput> {
  const rows: LogLineInput[] = []
  let overCap = 0
  for (const resourceLogs of payload.resourceLogs ?? []) {
    const service = serviceOf(resourceLogs.resource?.attributes)
    const identity = identityOf(resourceLogs.resource?.attributes)
    for (const scope of resourceLogs.scopeLogs ?? []) {
      for (const record of scope.logRecords ?? []) {
        if (rows.length >= MAX_RECORDS_PER_REQUEST) {
          overCap += 1
          continue
        }
        const severity = severityOf(record.severityNumber)
        const eventName = identityText(record.eventName)
        const attributes = fitted({
          ...identity,
          ...(eventName && { [EVENT_NAME_ATTRIBUTE]: eventName }),
          ...attributesOf(record.attributes),
        })
        rows.push({
          service,
          level: logLevelOf(severity, record.severityText),
          severity,
          message: messageOf(record.body, attributes[EVENT_NAME_ATTRIBUTE]),
          attributes,
          ...identityColumns(attributes),
          traceId: idOf(record.traceId),
          spanId: idOf(record.spanId),
          timestamp:
            fromNanos(record.timeUnixNano, now) ??
            fromNanos(record.observedTimeUnixNano, now) ??
            now,
        })
      }
    }
  }
  return { rows, rejected: overCap, reason: overCap ? overCapReason(overCap, 'log record') : null }
}

function nameOf(name: unknown): string {
  return cutText(String(name || '(unnamed)'), MAX_NAME_CHARS)
}

function spanEventsOf(span: OtlpSpan, startTime: Date, now: Date): SpanEvent[] {
  const room = { left: MAX_ATTRIBUTES_CHARS }
  return (span.events ?? []).slice(0, MAX_SPAN_EVENTS).map((event) => ({
    name: nameOf(event.name),
    timestamp: (fromNanos(event.timeUnixNano, now) ?? startTime).toISOString(),
    attributes: fitted(attributesOf(event.attributes), room),
  }))
}

/** The status message is the one human sentence an exporter attaches to a failed span. */
function spanAttributesOf(
  span: OtlpSpan,
  identity: Record<string, string>,
): Record<string, unknown> {
  const message = span.status?.message?.trim()
  return fitted({
    ...identity,
    ...(message && { 'otel.status_description': cutText(message, MAX_MESSAGE_CHARS) }),
    ...attributesOf(span.attributes),
  })
}

export function parseTraces(payload: OtlpTraces, now = new Date()): ParsedBatch<SpanInput> {
  const rows: SpanInput[] = []
  let overCap = 0
  let withoutId = 0
  for (const resourceSpans of payload.resourceSpans ?? []) {
    const service = serviceOf(resourceSpans.resource?.attributes)
    const identity = identityOf(resourceSpans.resource?.attributes)
    for (const scope of resourceSpans.scopeSpans ?? []) {
      for (const span of scope.spans ?? []) {
        const traceId = idOf(span.traceId)
        const spanId = idOf(span.spanId)
        if (!traceId || !spanId) {
          withoutId += 1
          continue
        }
        if (rows.length >= MAX_RECORDS_PER_REQUEST) {
          overCap += 1
          continue
        }
        const startTime = fromNanos(span.startTimeUnixNano, now) ?? now
        const attributes = spanAttributesOf(span, identity)
        rows.push({
          traceId,
          spanId,
          parentSpanId: idOf(span.parentSpanId),
          service,
          name: nameOf(span.name),
          kind: spanKindOf(span.kind),
          status: statusOf(span.status?.code),
          startTime,
          startMicros: microsOf(span.startTimeUnixNano),
          durationMs: durationMsOf(span.startTimeUnixNano, span.endTimeUnixNano),
          attributes,
          ...identityColumns(attributes),
          events: spanEventsOf(span, startTime, now),
        })
      }
    }
  }
  const reasons = [
    overCap > 0 && overCapReason(overCap, 'span'),
    withoutId > 0 && `${plural(withoutId, 'span')} without a valid trace id and span id`,
  ].filter((reason) => reason !== false)
  return { rows, rejected: overCap + withoutId, reason: reasons.join('; ') || null }
}
