import type { ParsedBatch } from '@code-whiskers/whiskers-service'
import type { Context } from 'elysia'

export type RouteContext = Pick<Context, 'request' | 'set'>

/** One OTLP signal: how its payload becomes rows, and what its partial success calls a drop. */
export interface OtlpSignal<Payload, Row> {
  name: string
  rejectedField: 'rejectedLogRecords' | 'rejectedSpans'
  parse: (payload: Payload) => ParsedBatch<Row>
  ingest: (projectId: string, rows: Row[]) => Promise<number>
}
