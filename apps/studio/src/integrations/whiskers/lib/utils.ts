import { slugOf } from '@/shared/github-url'
import { REFRESH_CHART_MAX_MS, REFRESH_MAX_MS, WINDOW_GRAINS } from './constants'
import type {
  IssueBadge,
  IssueMarks,
  IssueSort,
  LogFilterParams,
  ProjectScope,
  PullRequestState,
  TraceFilterParams,
  WhiskersIssue,
  WhiskersIssuePage,
  WhiskersPullRequest,
  WhiskersReview,
  WindowSpec,
} from './types'

/** On a whole grain, so a window that slides with the clock does not redraw its past each second. */
function startOf(sinceMs: number, now: number): number {
  const grain = sinceMs / WINDOW_GRAINS
  return Math.floor((now - sinceMs) / grain) * grain
}

/** Epoch-millisecond bounds for a request made at `now`; a relative window has no upper bound. */
export function windowParams(spec: WindowSpec, now = Date.now()): Record<string, string> {
  if ('sinceMs' in spec) return { from: String(startOf(spec.sinceMs, now)) }
  return { from: String(spec.from), to: String(spec.to) }
}

/** The same window cut into columns; a sliding one ends in the column that is still filling. */
export function columnParams(
  spec: WindowSpec,
  buckets: number,
  now = Date.now(),
): Record<string, string> {
  if (!('sinceMs' in spec)) return { ...windowParams(spec), buckets: String(buckets) }
  const from = startOf(spec.sinceMs, now)
  const step = spec.sinceMs / buckets
  const count = Math.ceil((now - from) / step)
  return { from: String(from), to: String(from + count * step), buckets: String(count) }
}

/** A live chart is worth a tenth of its column; a window that is over only gains late arrivals. */
export function refreshEveryMs(spec: WindowSpec, buckets: number): number {
  if (!('sinceMs' in spec)) return REFRESH_MAX_MS
  return Math.min(REFRESH_CHART_MAX_MS, Math.max(1_000, spec.sinceMs / buckets / 10))
}

export function logFilterParams(filter: LogFilterParams): Record<string, string | undefined> {
  const attrs = filter.attrs && Object.keys(filter.attrs).length ? filter.attrs : undefined
  return {
    service: filter.service,
    environment: filter.environment,
    levels: filter.levels?.length ? filter.levels.join(',') : undefined,
    q: filter.q,
    traceId: filter.traceId,
    spanId: filter.spanId,
    attrs: attrs ? JSON.stringify(attrs) : undefined,
  }
}

export function traceFilterParams(filter: TraceFilterParams): Record<string, string | undefined> {
  return {
    service: filter.service,
    environment: filter.environment,
    q: filter.q,
    errors: filter.hasErrors ? 'true' : undefined,
    minMs: filter.minMs ? String(filter.minMs) : undefined,
  }
}

/** The name of a pull request, by which the worker finds it and two lists tell that they share it. */
export function pullRequestRef({
  owner,
  repo,
  number,
}: Pick<WhiskersPullRequest, 'owner' | 'repo' | 'number'>): string {
  return `${slugOf({ owner, repo })}#${number}`.toLowerCase()
}

export function params(values: Record<string, string | undefined>): string {
  const defined = Object.entries(values).filter((entry): entry is [string, string] => !!entry[1])
  return defined.length ? `?${new URLSearchParams(defined)}` : ''
}

/** A scope with no projects has nothing to read; answer empty instead of asking for everything. */
export function scoped<T>(projectIds: ProjectScope, read: (projectId?: string) => Promise<T[]>) {
  return scopedOr(projectIds, [] as T[], read)
}

export function scopedOr<T>(
  projectIds: ProjectScope,
  empty: T,
  read: (projectId?: string) => Promise<T>,
): Promise<T> {
  if (projectIds?.length === 0) return Promise.resolve(empty)
  return read(projectIds?.join(','))
}

export function scopeKey(projectIds: ProjectScope): string | null {
  return projectIds ? projectIds.join(',') || '-' : null
}

/** Open until the worker says otherwise: one from before it knew names no state. */
export function pullRequestState(review: Pick<WhiskersReview, 'pullRequest'>): PullRequestState {
  return review.pullRequest?.state ?? 'open'
}

/** What an issue is here for, loudest first. Of two ways it came back, the later one speaks. */
export function loudestBadge({ badges, regressedAt, unarchivedAt }: IssueMarks): IssueBadge | null {
  const isRegressionNewer = (regressedAt?.getTime() ?? 0) > (unarchivedAt?.getTime() ?? 0)
  const comebacks: IssueBadge[] = isRegressionNewer
    ? ['regressed', 'returned']
    : ['returned', 'regressed']
  return [...comebacks, 'spiking' as const, 'new' as const].find((b) => badges.includes(b)) ?? null
}

const SORT_VALUE: Record<IssueSort, (issue: WhiskersIssue) => number> = {
  last_seen: (issue) => issue.lastSeen.getTime(),
  first_seen: (issue) => issue.firstSeen.getTime(),
  events: (issue) => issue.eventCount,
  users: (issue) => issue.userCount,
}

/** Rows `offset` to `end` of several answers read as one list, in the order whiskers sorts. */
export function mergeIssuePages(
  pages: WhiskersIssuePage[],
  sort: IssueSort,
  { offset, end }: { offset: number; end: number },
): WhiskersIssuePage {
  const valueOf = SORT_VALUE[sort]
  const issues = pages
    .flatMap((page) => page.issues)
    .sort((a, b) => valueOf(b) - valueOf(a) || (a.id < b.id ? 1 : -1))
  const total = pages.reduce((sum, page) => sum + page.total, 0)
  return {
    issues: issues.slice(offset, end),
    nextCursor: end < total ? String(end) : null,
    total,
  }
}
