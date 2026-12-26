import { createLogger } from '@code-whiskers/logger'
import {
  admit,
  costOf,
  ingestLogs,
  ingestSpans,
  type LogLineInput,
  OTLP_BODY_LIMITS,
  type OtlpLogs,
  type OtlpTraces,
  type ParsedBatch,
  parseLogs,
  parseTraces,
  payloadOf,
  projectForKey,
  readIngestBody,
  type SpanInput,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { type OtlpSignal, type RouteContext, turnAway } from '../shared'

const logger = createLogger('whiskers-otlp')

const NOT_JSON =
  'this endpoint reads OTLP as JSON, not protobuf: set OTEL_EXPORTER_OTLP_PROTOCOL=http/json. ' +
  'Python needs opentelemetry-exporter-otlp-json-http instead, with OTEL_TRACES_EXPORTER and ' +
  'OTEL_LOGS_EXPORTER set to otlp_json_http. Java, .NET and Ruby, and Go for logs, cannot send ' +
  'JSON; export to an OpenTelemetry Collector and give its otlp_http exporter `encoding: json`'

const NO_METRICS =
  'metrics are not kept here: set OTEL_METRICS_EXPORTER=none, or leave them out of the ' +
  "Collector's pipelines"

const LOGS: OtlpSignal<OtlpLogs, LogLineInput> = {
  name: 'logs',
  rejectedField: 'rejectedLogRecords',
  parse: parseLogs,
  ingest: ingestLogs,
}
const SPANS: OtlpSignal<OtlpTraces, SpanInput> = {
  name: 'spans',
  rejectedField: 'rejectedSpans',
  parse: parseTraces,
  ingest: ingestSpans,
}

function keyFrom(request: Request): string | undefined {
  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  return bearer ?? request.headers.get('x-codewhiskers-key') ?? undefined
}

/** Null for a body that is no export: not an object, or one whose lists are something else. */
function batchOf<Payload extends object, Row>(
  signal: OtlpSignal<Payload, Row>,
  payload: object | null,
): ParsedBatch<Row> | null {
  try {
    return payload && signal.parse(payload as Payload)
  } catch {
    return null
  }
}

async function receive<Payload extends object, Row>(
  { request, set }: RouteContext,
  signal: OtlpSignal<Payload, Row>,
) {
  const refuse = (status: number, error: string, projectId?: string) => {
    // Not for a stranger, who could fill the log.
    if (projectId) {
      logger.warn({ projectId, signal: signal.name, status, refusal: error }, 'request refused')
    }
    set.status = status
    return { error }
  }
  if (!request.headers.get('content-type')?.includes('application/json'))
    return refuse(415, NOT_JSON)
  const project = await projectForKey(keyFrom(request))
  if (!project) return refuse(401, 'unknown or missing project key')
  const refusal = admit(project.id, 'telemetry')
  if (refusal) return turnAway(set, refusal)
  const body = await readIngestBody(request, OTLP_BODY_LIMITS)
  const batch = body.ok ? batchOf(signal, payloadOf(body.bytes)) : null
  // Others were let in while this one was read.
  const late = admit(project.id, 'telemetry', costOf(body, batch?.rows.length ?? 0))
  if (late) return turnAway(set, late)
  if (!body.ok) {
    const advice = body.status === 413 ? "; lower the exporter's batch size" : ''
    return refuse(body.status, `${body.error}${advice}`, project.id)
  }
  if (!batch) {
    return refuse(400, `body is not an OTLP export of ${signal.name} in JSON`, project.id)
  }

  const { rows, rejected, reason } = batch
  await signal.ingest(project.id, rows)
  const about = { projectId: project.id, signal: signal.name, stored: rows.length }
  if (!rejected) {
    logger.info(about, 'otlp ingested')
    return {}
  }
  logger.warn({ ...about, rejected, reason }, 'otlp stored in part')
  return { partialSuccess: { [signal.rejectedField]: rejected, errorMessage: reason } }
}

/**
 * OTLP/HTTP with JSON bodies. Protobuf is refused with a pointer to the setting that switches an
 * exporter to JSON, rather than half-parsed. The handlers destructure on purpose: given the whole
 * context, Elysia reads the body first and leaves nothing to bound.
 */
export const otlpRoutes = new Elysia({ name: 'otlp', prefix: '/otlp/v1' })
  // Only the database can fail here, and an exporter sends a batch again after a 503, not a 500.
  .error(({ set }) => {
    set.status = 503
    return { error: 'the export could not be stored, send it again' }
  })
  // (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ log records in
  .post('/logs', ({ request, set }) => receive({ request, set }, LOGS))
  // (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ spans in
  .post('/traces', ({ request, set }) => receive({ request, set }, SPANS))
  // (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ metrics stay out, and the exporter's own log says how to stop them
  .post('/metrics', ({ set }) => {
    set.status = 404
    return { error: NO_METRICS }
  })
