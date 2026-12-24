import {
  LogPatternQuerySchema,
  LogQuerySchema,
  LogVolumeQuerySchema,
  ProjectScopeSchema,
  ServiceStatsQuerySchema,
  TelemetryRangeSchema,
  TraceParamsSchema,
  TraceQuerySchema,
  TraceStatsQuerySchema,
} from '@code-whiskers/whiskers-domain'
import {
  getLatestTelemetry,
  getLogPatterns,
  getLogs,
  getLogVolume,
  getServiceStats,
  getServices,
  getTrace,
  getTraceContext,
  getTraceStats,
  getTraces,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { logFilterOf, projectIdsOf, telemetryScopeOf, traceFilterOf } from '../shared'

/** Logs, traces and services read back out of what OTLP ingest stored. */
export const telemetryRoutes = new Elysia({ name: 'telemetry', prefix: '/v1' })
  // (｀-´)> when anything last arrived, however long ago: tells a quiet window from no set-up
  .get('/telemetry/latest', { query: ProjectScopeSchema }, ({ query }) =>
    getLatestTelemetry(projectIdsOf(query.projectId)),
  )
  // (｀-´)> log lines, newest first; `before` pages back from a line's id
  .get('/logs', { query: LogQuerySchema }, ({ query }) =>
    getLogs({ ...logFilterOf(query), before: query.before, limit: query.limit }),
  )
  // (｀-´)> lines per bucket and level: the histogram over the explorer
  .get('/logs/volume', { query: LogVolumeQuerySchema }, ({ query }) =>
    getLogVolume(logFilterOf(query), query.buckets),
  )
  // (｀-´)> lines grouped by shape; error and fatal unless `levels` says otherwise
  .get('/log-patterns', { query: LogPatternQuerySchema }, ({ query }) =>
    getLogPatterns({ ...logFilterOf(query), sort: query.sort }),
  )
  // (｀-´)> traces in the window, one row each; `before` pages on from a trace's id
  .get('/traces', { query: TraceQuerySchema }, ({ query }) =>
    getTraces({
      ...traceFilterOf(query),
      sort: query.sort,
      before: query.before,
      limit: query.limit,
    }),
  )
  // (｀-´)> what all of those traces add up to, whole-window and per bucket
  .get('/traces/stats', { query: TraceStatsQuerySchema }, ({ query }) =>
    getTraceStats(traceFilterOf(query), query.buckets),
  )
  // (｀-´)> one trace's spans, and what else it left behind
  .get('/traces/:traceId', { params: TraceParamsSchema }, ({ params }) => getTrace(params.traceId))
  .get('/traces/:traceId/context', { params: TraceParamsSchema }, ({ params }) =>
    getTraceContext(params.traceId),
  )
  // (｀-´)> every service that logged or traced in the window, today unless asked
  .get('/services', { query: TelemetryRangeSchema }, ({ query }) =>
    getServices(telemetryScopeOf(query)),
  )
  // (｀-´)> request rate, errors, latency and running versions per service over the window
  .get('/services/stats', { query: ServiceStatsQuerySchema }, ({ query }) =>
    getServiceStats(telemetryScopeOf(query), query.buckets),
  )
