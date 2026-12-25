import { countOf } from '@/components/shared/stats'
import type { WhiskersServiceStats, WhiskersServiceStatsPage } from '@/integrations/whiskers'
import { searchText } from '../../../shared/console-routing'
import { parseListSearch } from '../../../shared/list-search'
import { formatDuration, parseRangeSearch, WITHOUT_TAB } from '../../shared/telemetry-time'
import { formatRate, formatShare } from '../../shared/telemetry-words'
import { type ColumnSpan, laneScale, type TimeColumns, windowOf } from '../../shared/time-chart'
import type {
  RunsInRow,
  ServiceReading,
  ServiceRun,
  ServiceScales,
  ServiceSort,
  ServicesSearch,
  ServicesWindow,
} from './types'
import { RUN_QUIET_MS, RUNS_SHOWN, SERVICE_SORTS, SERVICES_RANGE_FALLBACK } from './values'

export function cleanServicesSearch(search: ServicesSearch): ServicesSearch {
  return Object.fromEntries(
    Object.entries(search).filter(([, value]) => value !== undefined && value !== ''),
  ) as ServicesSearch
}

export function parseServicesSearch(input: Record<string, unknown>): ServicesSearch {
  const sort = SERVICE_SORTS.find(({ value }) => value === input.sort)?.value
  return {
    ...WITHOUT_TAB,
    ...parseRangeSearch(input),
    ...parseListSearch(input),
    environment: searchText(input.environment),
    sort: sort === 'failing' ? undefined : sort,
  }
}

/** The same window and environment on another page, which would otherwise open on its own range. */
export function windowSearch(search: ServicesSearch): ServicesWindow {
  const { sort: _order, q: _words, ...rest } = search
  return { ...rest, range: search.range ?? SERVICES_RANGE_FALLBACK }
}

export function serviceColumns(page: WhiskersServiceStatsPage): TimeColumns {
  return {
    from: page.from.getTime(),
    stepMs: page.stepMs,
    count: page.services[0]?.points.length ?? 0,
  }
}

const ORDER: Record<
  ServiceSort,
  (service: WhiskersServiceStats) => [first: number, then: number, last: number]
> = {
  failing: ({ errors, logErrors, requests }) => [errors, logErrors, requests],
  busiest: ({ requests, logs }) => [requests, logs, 0],
  slowest: ({ p95Ms, requests }) => [p95Ms ?? -1, requests, 0],
  name: () => [0, 0, 0],
}

export function sortedServices(
  services: WhiskersServiceStats[],
  sort: ServiceSort = 'failing',
): WhiskersServiceStats[] {
  const measure = ORDER[sort]
  return [...services].sort((a, b) => {
    const [one, two, three] = measure(a)
    const [first, second, third] = measure(b)
    return first - one || second - two || third - three || a.service.localeCompare(b.service)
  })
}

/** By anything the row says about who it is: name, owner, repository, version, environment. */
export function matchingServices(
  services: WhiskersServiceStats[],
  needle: string,
): WhiskersServiceStats[] {
  const wanted = needle.trim().toLowerCase()
  if (!wanted) return services
  return services.filter(({ service, owner, repositories, runs }) =>
    [service, owner, ...repositories, ...runs.flatMap((run) => [run.environment, run.version])]
      .filter((text) => text !== null)
      .some((text) => text.toLowerCase().includes(wanted)),
  )
}

export function scalesOf(services: WhiskersServiceStats[]): ServiceScales {
  const points = services.flatMap((service) => service.points)
  return {
    requests: Math.max(0, ...points.map((point) => point.requests)),
    p95Ms: laneScale(points.map((point) => point.p95Ms ?? 0)),
    logs: Math.max(0, ...points.map((point) => point.logs)),
  }
}

/** Over the whole window, or the columns being read. Percentiles of several columns don't add up. */
export function readingOf(
  service: WhiskersServiceStats,
  columns: TimeColumns,
  span: ColumnSpan | null,
): ServiceReading {
  const whole = { start: 0, end: columns.count - 1 }
  const { from, to } = windowOf(columns, span ?? whole)
  const lengthMs = Math.max(0, to - from)
  if (!span) {
    const { requests, errors, p95Ms, logs, logErrors } = service
    return { requests, errors, p95Ms, logs, logErrors, lengthMs }
  }
  const points = service.points.slice(span.start, span.end + 1)
  const sum = (key: 'requests' | 'errors' | 'logs' | 'logErrors') =>
    points.reduce((total, point) => total + point[key], 0)
  return {
    requests: sum('requests'),
    errors: sum('errors'),
    p95Ms: points.length === 1 ? (points[0]?.p95Ms ?? null) : null,
    logs: sum('logs'),
    logErrors: sum('logErrors'),
    lengthMs,
  }
}

/** A service that takes no requests has lines to show, or at least spans within other traces. */
export const opensLines = ({ requests, logs }: WhiskersServiceStats): boolean =>
  requests === 0 && logs > 0

/** The table in a sentence per service, for a reader who moves through the charts by ear. */
export function describeServices(
  services: WhiskersServiceStats[],
  columns: TimeColumns,
  span: ColumnSpan | null,
): string {
  return services
    .map((service) => {
      const { requests, errors, p95Ms, logs, lengthMs } = readingOf(service, columns, span)
      if (requests === 0) return `${service.service} ${countOf(logs, 'line')}`
      const share = errors > 0 && `${formatShare(errors, requests)} failed`
      const slow = p95Ms !== null && `p95 ${formatDuration(p95Ms)}`
      const parts = [formatRate(requests, lengthMs), share, slow].filter(Boolean)
      return `${service.service} ${parts.join(', ')}`
    })
    .join('; ')
}

/** What the worker answered with when more reported than a page can show. */
export function busiestOnly({ services, total = 0 }: WhiskersServiceStatsPage): string | undefined {
  if (total <= services.length) return undefined
  return `the ${services.length} busiest of ${countOf(total, 'service')}`
}

export function servicesNote(shown: number, page: WhiskersServiceStatsPage): string {
  const busiest = busiestOnly(page)
  if (!busiest) return countOf(shown, 'service')
  const isAll = shown === page.services.length
  return isAll ? `Only ${busiest}` : `${countOf(shown, 'service')} among ${busiest}`
}

export function runName({ environment, version }: ServiceRun): string {
  return [environment, version].filter(Boolean).join(' ')
}

const byName = (a: ServiceRun, b: ServiceRun) => runName(a).localeCompare(runName(b))

/**
 * The runs a row has room for, by name, and the rest. The live ones come first and are chosen by
 * name too: they take turns to report, and whoever spoke last would push another one out.
 */
export function runsInRow(runs: ServiceRun[]): RunsInRow {
  const named = runs.filter((run) => run.environment || run.version)
  const heardAt = ({ lastSeen }: ServiceRun) => lastSeen.getTime()
  const latest = Math.max(...named.map(heardAt))
  const isQuiet = (run: ServiceRun) => latest - heardAt(run) > RUN_QUIET_MS
  const quiet = named.filter(isQuiet).sort((a, b) => heardAt(b) - heardAt(a))
  const ranked = [...named.filter((run) => !isQuiet(run)).sort(byName), ...quiet]
  return { shown: ranked.slice(0, RUNS_SHOWN).sort(byName), more: ranked.slice(RUNS_SHOWN) }
}

/** Nobody says where or what they run, so the page has to say how. */
export function isAnonymous(services: WhiskersServiceStats[]): boolean {
  return services.every(({ runs }) => runs.every((run) => !run.environment && !run.version))
}
