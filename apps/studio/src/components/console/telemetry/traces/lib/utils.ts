import { countOf, formatInteger } from '@/components/shared/stats'
import type { MenuOption } from '@/components/shared/toolbar'
import type {
  ProjectScope,
  TraceFilterParams,
  WhiskersTrace,
  WhiskersTracePoint,
  WhiskersTraceStats,
} from '@/integrations/whiskers'
import { upperFirst } from '@/shared/letter-case'
import { searchText } from '../../../shared/console-routing'
import {
  formatDuration,
  formatLimit,
  parseRangeSearch,
  searchNumber,
  WITHOUT_TAB,
} from '../../shared/telemetry-time'
import { formatShare } from '../../shared/telemetry-words'
import { type ColumnSpan, NO_COLUMNS, type TimeColumns } from '../../shared/time-chart'
import type { DurationMark, DurationScale, TraceSearch } from './types'
import { MIN_DURATIONS_MS } from './values'

/** Legacy `?tab=1` meant "with errors" and `?tab=2` "slowest". */
export function parseTraceSearch(input: Record<string, unknown>): TraceSearch {
  const tab = Number(input.tab)
  return {
    ...WITHOUT_TAB,
    ...parseRangeSearch(input),
    q: searchText(input.q),
    service: searchText(input.service),
    environment: searchText(input.environment),
    errors: input.errors === true || input.errors === 'true' || tab === 1 || undefined,
    minMs: searchNumber(input.minMs),
    sort: input.sort === 'slowest' || tab === 2 ? 'slowest' : undefined,
  }
}

/**
 * The next URL, from what was read of this one: a legacy `?tab=` must not outlive its filter. Keys
 * that are not this page's own stay.
 */
export function nextTraceSearch(
  previous: Record<string, unknown>,
  patch: Partial<TraceSearch>,
): TraceSearch {
  return Object.fromEntries(
    Object.entries({ ...previous, ...parseTraceSearch(previous), ...patch }).filter(
      ([, value]) => value !== undefined && value !== false && value !== '',
    ),
  )
}

export function toTraceFilter(search: TraceSearch, projectIds: ProjectScope): TraceFilterParams {
  return {
    projectIds,
    service: search.service,
    environment: search.environment,
    q: search.q,
    hasErrors: search.errors,
    minMs: search.minMs,
  }
}

export function isTraceSearchFiltered(search: TraceSearch): boolean {
  const { q, service, environment, errors, minMs } = search
  return !!(q || service || environment || errors || minMs)
}

export function suggestTraceViewName(search: TraceSearch): string {
  const parts = [
    search.service,
    search.environment,
    search.errors && 'failed',
    search.minMs && `over ${formatLimit(search.minMs)}`,
    search.q && `“${search.q}”`,
  ]
  const name = parts.filter(Boolean).join(' · ') || 'All traces'
  const isNamed = search.service || search.environment
  return (isNamed ? name : upperFirst(name)).slice(0, 80)
}

/** The usual steps, and whatever a link asked for beside them. */
export function minDurationOptions(minMs: number | undefined): MenuOption[] {
  const steps = [...new Set([...MIN_DURATIONS_MS, ...(minMs ? [minMs] : [])])]
  return steps
    .sort((a, b) => a - b)
    .map((ms) => ({ value: String(ms), label: `Over ${formatLimit(ms)}` }))
}

/** A page may repeat a trace that was still running when the one before it was read. */
export function uniqueTraces(pages: WhiskersTrace[][]): WhiskersTrace[] {
  const byId = new Map<string, WhiskersTrace>()
  for (const trace of pages.flat()) if (!byId.has(trace.traceId)) byId.set(trace.traceId, trace)
  return [...byId.values()]
}

/**
 * One scale for every bar, taken from the whole window so it holds from page to page. It ends at
 * twice the p95: one trace that hung for a minute would make all the others look instant. Until the
 * totals are in, the traces at hand set it the same way, without a p95 to show.
 */
export function durationScale(
  stats: WhiskersTraceStats | undefined,
  traces: WhiskersTrace[],
): DurationScale {
  const atHand = traces.map((trace) => trace.durationMs).sort((a, b) => a - b)
  const slowest = stats?.slowestMs ?? atHand.at(-1) ?? 0
  const usual = stats?.p95Ms ?? atHand[Math.ceil(atHand.length * 0.95) - 1] ?? 0
  const fullMs = usual ? Math.min(slowest, usual * 2) : slowest
  return { fullMs: Math.max(fullMs, Number.EPSILON), p95Ms: stats?.p95Ms ?? null }
}

export function durationMark(durationMs: number, { fullMs }: DurationScale): DurationMark {
  return {
    percent: Math.min(100, (durationMs / fullMs) * 100),
    isCut: durationMs > fullMs * 1.001,
  }
}

export function traceColumns(stats: WhiskersTraceStats | undefined): TimeColumns {
  if (!stats) return NO_COLUMNS
  return { from: stats.from.getTime(), stepMs: stats.stepMs, count: stats.points.length }
}

export function sumPoints(points: WhiskersTracePoint[]) {
  return {
    count: points.reduce((sum, point) => sum + point.count, 0),
    errors: points.reduce((sum, point) => sum + point.errors, 0),
  }
}

/** Percentiles of several columns cannot be added up, so only a single one names them. */
export function describePoints(points: WhiskersTracePoint[], span: ColumnSpan): string {
  const chosen = points.slice(span.start, span.end + 1)
  const { count, errors } = sumPoints(chosen)
  const [only] = chosen
  if (count === 0) return 'no traces'
  return [
    countOf(count, 'trace'),
    errors > 0 && `${formatInteger(errors)} failed`,
    chosen.length === 1 && only?.p50Ms != null && `p50 ${formatDuration(only.p50Ms)}`,
    chosen.length === 1 && only?.p95Ms != null && `p95 ${formatDuration(only.p95Ms)}`,
  ]
    .filter(Boolean)
    .join(', ')
}

export function failuresText({
  count,
  errors,
}: Pick<WhiskersTraceStats, 'count' | 'errors'>): string {
  if (errors === 0) return 'None failed'
  return `${formatInteger(errors)} failed, ${formatShare(errors, count)}`
}

/** Where the failures are counted; the rows and the durations stay those of whole traces. */
export function failuresPlace({ service, environment }: TraceSearch): string | null {
  if (service) return 'in this service'
  return environment ? 'in this environment' : null
}

/** What the list holds of what there is, in the order it is in. */
export function tracesNote(shown: number, total: number | undefined, sort: TraceSearch['sort']) {
  const isAll = total === undefined || total <= shown
  if (sort === 'slowest') {
    return isAll
      ? `${countOf(shown, 'trace')}, slowest first`
      : `The ${formatInteger(shown)} slowest of ${countOf(total, 'trace')}`
  }
  return isAll
    ? `${countOf(shown, 'trace')}, newest first`
    : `${formatInteger(shown)} of ${countOf(total, 'trace')}, newest first`
}
