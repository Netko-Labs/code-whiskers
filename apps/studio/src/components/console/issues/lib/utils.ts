import { formatCount } from '@/components/shared/stats'
import type { MenuOption } from '@/components/shared/toolbar'
import type { TriageRecord } from '@/integrations/studio-api'
import {
  ISSUE_ID_BATCH,
  ISSUE_SORTS,
  ISSUE_STATUS_FILTERS,
  type IssueListParams,
  type IssueStatusFilter,
  type ProjectScope,
  type WhiskersIssue,
  type WhiskersProject,
  type WhiskersRelease,
} from '@/integrations/whiskers'
import { upperFirst } from '@/shared/letter-case'
import { searchText } from '../../shared/console-routing'
import { shortRelease } from '../../shared/issue-lifecycle'
import { STATUS_WORDS } from '../../shared/saved-view'
import { DEFAULT_SORT, DEFAULT_STATUS, VIEW_NAME_LIMIT } from './constants'
import type {
  BulkTargets,
  FacetValues,
  IssueListFacts,
  IssueListKind,
  IssueListView,
  IssueSearch,
  SavedIssueView,
  SharedAssignee,
} from './types'
import {
  ISSUE_TABS,
  ISSUES_NOTE,
  REGRESSIONS_NOTE,
  SORT_OPTIONS,
  UNSET_SEARCH,
  WHOLE_ISSUE_NOTE,
} from './values'

/** Drops what is empty or the default, so a plain list has a plain address. */
export function cleanIssueSearch(search: IssueSearch): IssueSearch {
  const defaults: IssueSearch = { status: DEFAULT_STATUS, sort: DEFAULT_SORT }
  return Object.fromEntries(
    Object.entries(search).filter(
      ([key, value]) => value && value !== defaults[key as keyof IssueSearch],
    ),
  )
}

/** Older links carry the tab as its position. */
export function parseIssueSearch(input: Record<string, unknown>): IssueSearch {
  const search = cleanIssueSearch({
    status:
      ISSUE_STATUS_FILTERS.find((status) => status === input.status) ??
      ISSUE_TABS[Number(input.tab)]?.status,
    q: searchText(input.q),
    environment: searchText(input.environment),
    release: searchText(input.release),
    mine: searchText(input.mine) === '1' ? '1' : undefined,
    sort: ISSUE_SORTS.find((sort) => sort === input.sort),
  })
  return { ...UNSET_SEARCH, ...search }
}

/** The next address, from what was read of this one. Keys that are not this page's own stay. */
export function nextIssueSearch(
  previous: Record<string, unknown>,
  patch: Partial<IssueSearch>,
): IssueSearch {
  return cleanIssueSearch({ ...previous, ...parseIssueSearch(previous), ...patch })
}

/** What a saved view keeps of the address; the scope it was saved in is added by whoever saves. */
export function toSavedParams({ kind, search }: SavedIssueView): Record<string, unknown> {
  return { ...parseIssueSearch(search), ...(kind === 'regressions' && { regressed: true }) }
}

export function parseSavedParams(params: Record<string, unknown>): SavedIssueView {
  return {
    kind: params.regressed === true ? 'regressions' : 'issues',
    search: parseIssueSearch(params),
  }
}

/** The view's filters in words, in the order the toolbar has them. */
function describeIssueSearch({ kind, search }: SavedIssueView): string[] {
  const { environment, release, mine, q, sort } = search
  const sorted = SORT_OPTIONS.find((option) => option.value === sort)
  return [
    kind === 'regressions' ? 'regressions' : STATUS_WORDS[statusOf(kind, search)],
    environment,
    release && shortRelease(release),
    mine && 'assigned to me',
    q && `“${q}”`,
    sorted && `${sorted.label.toLowerCase()} first`,
  ].filter((part): part is string => !!part)
}

export function suggestedViewName(view: SavedIssueView): string {
  const name = upperFirst(describeIssueSearch(view).join(' · '))
  return name.length > VIEW_NAME_LIMIT ? `${name.slice(0, VIEW_NAME_LIMIT - 1)}…` : name
}

export function statusOf(kind: IssueListKind, search: IssueSearch): IssueStatusFilter {
  return kind === 'regressions' ? 'unresolved' : (search.status ?? DEFAULT_STATUS)
}

/** One of what a tab holds. Saying "no issue" while others were not looked through would be wrong. */
export function issueNoun(kind: IssueListKind, status: IssueStatusFilter): string {
  if (kind === 'regressions') return 'regression'
  return status === 'all' ? 'issue' : `${STATUS_WORDS[status]} issue`
}

/** The status is a tab, not a filter: an empty tab is news, a filter that hides rows is not. */
export function isIssueSearchFiltered({ q, environment, release, mine }: IssueSearch): boolean {
  return !!(q || environment || release || mine)
}

export function issueListParams(
  kind: IssueListKind,
  search: IssueSearch,
  projectIds: ProjectScope,
  ids: string[] | undefined,
): IssueListParams {
  return {
    projectIds,
    status: statusOf(kind, search),
    environment: search.environment,
    release: search.release,
    q: search.q,
    sort: search.sort ?? DEFAULT_SORT,
    ids,
    isRegressed: kind === 'regressions' || undefined,
  }
}

/** The one thing to know at the end of the list, when there is one. */
export function listNote(
  kind: IssueListKind,
  { status, environment, release }: Pick<IssueListParams, 'status' | 'environment' | 'release'>,
): string | undefined {
  if (environment || release) return WHOLE_ISSUE_NOTE
  return kind === 'regressions' ? REGRESSIONS_NOTE : ISSUES_NOTE[status]
}

/** Studio's word for each status whiskers mirrors; an assignment alone leaves the record `open`. */
const RECORD_STATUS: Record<string, string> = {
  unresolved: 'open',
  resolved: 'resolved',
  archived: 'archived',
}

/**
 * The viewer's issues by id: studio owns assignees, so whiskers is asked for a known set. Everything
 * ever assigned counts, so once it no longer fits one request only the tab's own status is asked
 * for; below that the whole set goes, and an issue whose last change is still on its way shows too.
 */
export function assignedIssueIds(
  records: TriageRecord[],
  viewerId: string | undefined,
  status: IssueStatusFilter,
): string[] {
  const mine = records.filter(
    (record) => record.itemKind === 'issue' && !!viewerId && record.assigneeUserId === viewerId,
  )
  const isNarrowed = mine.length > ISSUE_ID_BATCH && status !== 'all'
  return mine
    .filter((record) => !isNarrowed || record.status === RECORD_STATUS[status])
    .map((record) => record.itemRef)
}

/** Rows win over everything, then what is unknown, then why there is nothing. */
export function listViewOf(facts: IssueListFacts): IssueListView {
  if (facts.rowCount > 0) return 'rows'
  if (facts.isFailed) return 'failed'
  if (facts.isPending) return 'loading'
  if (facts.hasNoProjects) return 'no-projects'
  if (facts.isOutOfReach) return 'out-of-reach'
  if (facts.isFiltered) return 'no-matches'
  return facts.isSilent ? 'silent' : 'empty'
}

/** The projects in view when none has ever sent an event: no issues then says nothing about them. */
export function silentProjectsOf(
  projects: WhiskersProject[] = [],
  scopeIds?: string[],
): WhiskersProject[] {
  const inView = projects.filter(({ id }) => scopeIds?.includes(id) ?? true)
  return inView.every(({ lastEventAt }) => lastEventAt === null) ? inView : []
}

/** Newest release first; a value in the address stays pickable even when nothing reports it. */
export function filterOptions(
  releases: WhiskersRelease[],
  known: string[],
  search: IssueSearch,
): FacetValues {
  const newest = [...releases].sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime())
  const seen = [
    ...known,
    ...newest.flatMap(({ environment, environments }) => [
      ...environments.map(({ name }) => name),
      ...(environment ? [environment] : []),
    ]),
  ]
  const withPicked = (values: string[], picked: string | undefined) => [
    ...new Set(picked ? [...values, picked] : values),
  ]
  return {
    environments: withPicked(seen, search.environment),
    releases: withPicked(
      newest.map((release) => release.release),
      search.release,
    ),
  }
}

export function releaseOptions(values: string[]): MenuOption[] {
  const choices = values.map((value) => ({ value, label: shortRelease(value) }))
  const counts = new Map<string, number>()
  for (const { label } of choices) counts.set(label, (counts.get(label) ?? 0) + 1)
  return choices.map(({ value, label }) => ({
    value,
    title: value,
    label: counts.get(label) === 1 ? label : value,
  }))
}

export function bulkTargets(issues: WhiskersIssue[]): BulkTargets {
  const without = (status: WhiskersIssue['status']) =>
    issues.filter((issue) => issue.status !== status)
  return {
    resolve: without('resolved'),
    archive: without('archived'),
    reopen: without('unresolved'),
  }
}

export function isPutAway(issues: WhiskersIssue[]): boolean {
  return issues.every(({ status }) => status !== 'unresolved')
}

export function sharedAssignee(assigneeIds: (string | null)[]): SharedAssignee {
  const distinct = [...new Set(assigneeIds)]
  return {
    assigneeUserId: distinct.length === 1 ? (distinct[0] ?? null) : null,
    canUnassign: distinct.some((id) => id !== null),
  }
}

/** None is not nobody: it says that no event named a user. */
export function usersText(count: number): string {
  return count === 0 ? '–' : formatCount(count)
}

/** Color is for what changed for the worse; a known error keeps a quiet trend. */
export function isLoud({ status, badges }: Pick<WhiskersIssue, 'status' | 'badges'>): boolean {
  return status === 'unresolved' && badges.some((badge) => badge !== 'new')
}
