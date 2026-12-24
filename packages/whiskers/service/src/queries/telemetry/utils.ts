import { UNSTORABLE_ESCAPE } from '../../shared/jsonb'
import { MIN_STEP_MS, WINDOW_SLICES } from './constants'
import type {
  BucketPlan,
  LevelBand,
  ServiceIdentity,
  ServiceLogRow,
  ServicePoint,
  ServicePointRow,
  ServiceRunRow,
  ServiceStats,
  ServiceTotalRow,
  TelemetryLevel,
  TimeWindow,
  TracePoint,
  TracePointRow,
  VolumeBucket,
  VolumeRow,
} from './types'

/** An open end falls back to `fallbackMs` before the other; a reversed pair is swapped. */
export function windowOf(
  from: Date | undefined,
  to: Date | undefined,
  fallbackMs: number,
  now = new Date(),
): TimeWindow {
  const end = to ?? now
  const start = from ?? new Date(end.getTime() - fallbackMs)
  return start <= end ? { from: start, to: end } : { from: end, to: start }
}

/** Where each wider read of the newest end starts; the last one is the whole window. */
export function sliceStarts({ from, to }: TimeWindow): Date[] {
  const span = Math.max(0, to.getTime() - from.getTime())
  return span === 0 ? [from] : WINDOW_SLICES.map((share) => new Date(to.getTime() - span / share))
}

export function bucketPlan(window: TimeWindow, count: number): BucketPlan {
  const span = window.to.getTime() - window.from.getTime()
  return { ...window, count, stepMs: Math.max(MIN_STEP_MS, Math.ceil(span / count)) }
}

export function levelBand(level: string): LevelBand {
  const upper = level.toUpperCase()
  if (upper === 'ERROR' || upper === 'FATAL') return 'error'
  if (upper === 'WARN') return 'warn'
  if (upper === 'DEBUG' || upper === 'TRACE') return 'debug'
  return 'info'
}

export function storedLevels(levels: TelemetryLevel[]): string[] {
  return levels.map((level) => level.toUpperCase())
}

/** `%` and `_` are ILIKE wildcards; a search for them means the characters. */
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`
}

/** An object or a list Postgres can read as jsonb; anything else is compared as plain text. */
export function isStructured(value: string): boolean {
  if (!/^\s*[[{]/.test(value) || UNSTORABLE_ESCAPE.test(value)) return false
  try {
    return typeof JSON.parse(value) === 'object'
  } catch {
    return false
  }
}

function startOf(plan: BucketPlan, index: number): Date {
  return new Date(plan.from.getTime() + index * plan.stepMs)
}

function inPlan(plan: BucketPlan, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < plan.count
}

/** Every bucket present, empty ones as zeros, so the chart's x axis is the range itself. */
export function fillVolume(rows: VolumeRow[], plan: BucketPlan): VolumeBucket[] {
  const buckets = Array.from({ length: plan.count }, (_, index) => ({
    start: startOf(plan, index),
    error: 0,
    warn: 0,
    info: 0,
    debug: 0,
  }))
  for (const row of rows) {
    const bucket = buckets[row.bucket]
    if (bucket && inPlan(plan, row.bucket)) bucket[levelBand(row.level)] += row.count
  }
  return buckets
}

function fillPoints(
  requests: ServicePointRow[],
  logs: ServiceLogRow[],
  plan: BucketPlan,
): ServicePoint[] {
  return Array.from({ length: plan.count }, (_, index) => {
    const request = requests.find((row) => row.bucket === index)
    const log = logs.find((row) => row.bucket === index)
    return {
      start: startOf(plan, index),
      requests: request?.requests ?? 0,
      errors: request?.errors ?? 0,
      p50Ms: request?.p50Ms ?? null,
      p95Ms: request?.p95Ms ?? null,
      logs: log?.logs ?? 0,
      logErrors: log?.logErrors ?? 0,
    }
  })
}

export function fillTracePoints(rows: TracePointRow[], plan: BucketPlan): TracePoint[] {
  const found = new Map(rows.map(({ bucket, ...figures }) => [bucket, figures]))
  return Array.from({ length: plan.count }, (_, index) => ({
    start: startOf(plan, index),
    ...(found.get(index) ?? { count: 0, errors: 0, p50Ms: null, p95Ms: null }),
  }))
}

function latest(a: Date | null, b: Date | null): Date | null {
  if (!a) return b
  if (!b) return a
  return a > b ? a : b
}

function distinct(values: (string | null)[]): string[] {
  return [...new Set(values.filter((value) => value !== null))]
}

export function environmentsOf(runs: ServiceRunRow[]): string[] {
  return distinct(runs.map((run) => run.environment)).sort()
}

/** `runs` newest first, as the query returns them: the first of each kind is the current one. */
export function identityOf(runs: ServiceRunRow[]): ServiceIdentity {
  return {
    owner: runs.find((run) => run.owner)?.owner ?? null,
    repositories: distinct(runs.map((run) => run.repository)).sort(),
    runs: [...Map.groupBy(runs, (run) => run.environment)].flatMap(([environment, own]) => {
      const [newest] = own
      if (!newest) return []
      const version = own.find((run) => run.version)?.version ?? null
      return [{ environment, version, lastSeen: newest.lastSeen }]
    }),
  }
}

/**
 * Spans give requests, errors and latency; logs give volume. A service that only logs still
 * gets a row, with an empty request series.
 */
export function mergeServiceStats(
  totals: ServiceTotalRow[],
  points: ServicePointRow[],
  logs: ServiceLogRow[],
  plan: BucketPlan,
  runs: ServiceRunRow[] = [],
): ServiceStats[] {
  const totalOf = new Map(totals.map((row) => [row.service, row]))
  const pointsOf = Map.groupBy(points, (row) => row.service)
  const linesOf = Map.groupBy(logs, (row) => row.service)
  const runsOf = Map.groupBy(runs, (row) => row.service)
  return [...new Set([...totalOf.keys(), ...linesOf.keys()])]
    .map((service) => {
      const total = totalOf.get(service)
      const lines = linesOf.get(service) ?? []
      return {
        service,
        requests: total?.requests ?? 0,
        errors: total?.errors ?? 0,
        p50Ms: total?.p50Ms ?? null,
        p95Ms: total?.p95Ms ?? null,
        logs: lines.reduce((sum, row) => sum + row.logs, 0),
        logErrors: lines.reduce((sum, row) => sum + row.logErrors, 0),
        lastSeen: lines.reduce((seen, row) => latest(seen, row.lastSeen), total?.lastSeen ?? null),
        ...identityOf(runsOf.get(service) ?? []),
        points: fillPoints(pointsOf.get(service) ?? [], lines, plan),
      }
    })
    .sort(
      (a, b) => b.requests + b.logs - (a.requests + a.logs) || a.service.localeCompare(b.service),
    )
}

export function textOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

export function numberOrNull(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value)
}
