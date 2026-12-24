import type {
  IssueSort,
  LogFilterParams,
  ProjectScope,
  PullRequestState,
  WhiskersIssue,
  WhiskersIssuePage,
  WhiskersReview,
  WindowSpec,
} from './types'

/** Epoch-millisecond bounds for a request made at `now`; a relative window has no upper bound. */
export function windowParams(spec: WindowSpec, now = Date.now()): Record<string, string> {
  if ('sinceMs' in spec) return { from: String(now - spec.sinceMs) }
  return { from: String(spec.from), to: String(spec.to) }
}

export function logFilterParams(filter: LogFilterParams): Record<string, string | undefined> {
  const attrs = filter.attrs && Object.keys(filter.attrs).length ? filter.attrs : undefined
  return {
    service: filter.service,
    levels: filter.levels?.length ? filter.levels.join(',') : undefined,
    q: filter.q,
    traceId: filter.traceId,
    attrs: attrs ? JSON.stringify(attrs) : undefined,
  }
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
