import type { Span, TELEMETRY_LEVELS, TRACE_SORTS } from '@code-whiskers/whiskers-domain'
import type { LEVEL_BANDS } from './constants'

export type Attributes = Record<string, unknown>

export type TelemetryLevel = (typeof TELEMETRY_LEVELS)[number]
type TraceSort = (typeof TRACE_SORTS)[number]
export type LevelBand = (typeof LEVEL_BANDS)[number]

export interface TimeWindow {
  from: Date
  to: Date
}

/** What every telemetry read can be narrowed by; an open end falls back to its default window. */
export interface TelemetryScope {
  projectIds?: string[]
  environment?: string
  from?: Date
  to?: Date
}

export interface LogFilter extends TelemetryScope {
  service?: string
  levels?: TelemetryLevel[]
  query?: string
  traceId?: string
  spanId?: string
  attrs?: Record<string, string>
}

export interface LogPage extends LogFilter {
  before?: number
  limit?: number
}

export type VolumeBucket = { start: Date } & Record<LevelBand, number>

export interface VolumeRow {
  bucket: number
  level: string
  count: number
}

export interface LogVolume {
  from: Date
  to: Date
  stepMs: number
  buckets: VolumeBucket[]
}

export interface TraceFilter extends TelemetryScope {
  service?: string
  query?: string
  hasErrors?: boolean
  minMs?: number
}

export interface TracePage extends TraceFilter {
  sort: TraceSort
  before?: string
  limit?: number
}

export interface TraceSummary {
  traceId: string
  rootName: string
  rootService: string
  startedAt: Date
  durationMs: number
  spans: number
  errors: number
}

export interface TracePoint {
  start: Date
  count: number
  errors: number
  p50Ms: number | null
  p95Ms: number | null
}

export type TracePointRow = Omit<TracePoint, 'start'> & { bucket: number }

export interface TraceStats extends Omit<TracePoint, 'start'> {
  from: Date
  to: Date
  stepMs: number
  slowestMs: number | null
  points: TracePoint[]
}

export type TraceSpan = Span & { offsetMs: number }

export interface LatestTelemetry {
  lastLogAt: Date | null
  lastSpanAt: Date | null
}

/** An issue the trace ran into: its first event there, and how many there were. */
interface TraceError {
  eventId: string
  issueId: string
  title: string
  level: string
  receivedAt: Date
  count: number
}

export interface TraceContext {
  /** Every row the trace has, also past those `getTrace` answers with. */
  spans: number
  logs: number
  /** The first issues it ran into; `issues` says how many there were. */
  errors: TraceError[]
  issues: number
}

export interface ServiceSummary {
  service: string
  logs: number
  logErrors: number
  spans: number
  spanErrors: number
  p50Ms: number | null
  p95Ms: number | null
  lastSeen: Date | null
  environments: string[]
}

export interface ServiceRunRow {
  service: string
  environment: string | null
  version: string | null
  owner: string | null
  repository: string | null
  lastSeen: Date
}

/** The newest version seen in one environment; null for exporters that name neither. */
type ServiceRun = Pick<ServiceRunRow, 'environment' | 'version' | 'lastSeen'>

export interface ServiceIdentity {
  owner: string | null
  /** The repositories linked to the projects this service reports to. */
  repositories: string[]
  runs: ServiceRun[]
}

export interface ServicePoint {
  start: Date
  requests: number
  errors: number
  p50Ms: number | null
  p95Ms: number | null
  logs: number
  logErrors: number
}

export interface ServiceStats extends ServiceIdentity {
  service: string
  requests: number
  errors: number
  p50Ms: number | null
  p95Ms: number | null
  logs: number
  logErrors: number
  lastSeen: Date | null
  points: ServicePoint[]
}

export interface ServiceStatsPage {
  from: Date
  to: Date
  stepMs: number
  /** How many reported; `services` holds the busiest of them. */
  total: number
  services: ServiceStats[]
}

export interface ServicePointRow {
  service: string
  bucket: number
  requests: number
  errors: number
  p50Ms: number | null
  p95Ms: number | null
}

export interface ServiceTotalRow {
  service: string
  requests: number
  errors: number
  p50Ms: number | null
  p95Ms: number | null
  lastSeen: Date | null
}

/** One bucket of one service's lines. */
export interface ServiceLogRow {
  service: string
  bucket: number
  logs: number
  logErrors: number
  lastSeen: Date | null
}

export interface BucketPlan extends TimeWindow {
  stepMs: number
  count: number
}
