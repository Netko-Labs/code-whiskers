import type { LogLine, logLineTable, spanTable } from '@code-whiskers/whiskers-domain'

export type OtlpValue = {
  stringValue?: string
  intValue?: string | number
  doubleValue?: number
  boolValue?: boolean
  arrayValue?: { values?: OtlpValue[] }
  kvlistValue?: { values?: OtlpAttribute[] }
}

export type OtlpAttribute = { key: string; value?: OtlpValue }

export type OtlpResource = { attributes?: OtlpAttribute[] }

export type OtlpLogRecord = {
  timeUnixNano?: string
  observedTimeUnixNano?: string
  severityNumber?: number | string
  severityText?: string
  body?: OtlpValue
  eventName?: string
  attributes?: OtlpAttribute[]
  traceId?: string
  spanId?: string
}

export type OtlpLogs = {
  resourceLogs?: {
    resource?: OtlpResource
    scopeLogs?: { logRecords?: OtlpLogRecord[] }[]
  }[]
}

type OtlpSpanEvent = {
  timeUnixNano?: string
  name?: string
  attributes?: OtlpAttribute[]
}

export type OtlpSpan = {
  traceId?: string
  spanId?: string
  parentSpanId?: string
  name?: string
  kind?: number | string
  startTimeUnixNano?: string
  endTimeUnixNano?: string
  status?: { code?: number | string; message?: string }
  attributes?: OtlpAttribute[]
  events?: OtlpSpanEvent[]
}

export type OtlpTraces = {
  resourceSpans?: {
    resource?: OtlpResource
    scopeSpans?: { spans?: OtlpSpan[] }[]
  }[]
}

/** What to store, and what will not be: OTLP reports the rest as a partial success. */
export type ParsedBatch<Row> = {
  rows: Row[]
  rejected: number
  reason: string | null
}

/** Characters a row may still take. */
export type Room = { left: number }

export type Identity = Pick<LogLine, 'environment' | 'version' | 'owner'>
export type LogLineInput = Omit<typeof logLineTable.$inferInsert, 'projectId'>
export type SpanInput = Omit<typeof spanTable.$inferInsert, 'projectId'> & { startMicros?: number }
