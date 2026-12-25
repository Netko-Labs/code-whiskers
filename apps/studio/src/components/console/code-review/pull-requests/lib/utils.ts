import type {
  PullRequestState,
  WhiskersPullRequest,
  WhiskersPullRequestList,
} from '@/integrations/whiskers'
import { searchText } from '../../../shared/console-routing'
import type {
  ArrivalEntry,
  ArrivalMemory,
  PullRequestGroup,
  PullRequestListFacts,
  PullRequestListView,
  PullRequestSearch,
} from './types'
import { BANDS, UNSET_SEARCH } from './values'

export function parsePullRequestSearch(input: Record<string, unknown>): PullRequestSearch {
  return {
    ...UNSET_SEARCH,
    state: (['merged', 'closed'] as const).find((state) => state === input.state),
    q: searchText(input.q),
    mine: searchText(input.mine) === '1' ? '1' : undefined,
  }
}

/** The next address, from what was read of this one. Keys that are not this page's own stay. */
export function nextPullRequestSearch(
  previous: Record<string, unknown>,
  patch: Partial<PullRequestSearch>,
): PullRequestSearch {
  return { ...previous, ...parsePullRequestSearch({ ...previous, ...patch }) }
}

/** The state is a tab, not a filter: an empty tab is news, a filter that hides rows is not. */
export function isFiltered({ q, mine }: PullRequestSearch): boolean {
  return !!(q || mine)
}

export function pullRequestListView({
  rowCount,
  counts,
  isPending,
  isFailed,
  hasRepository,
  isScoped,
  isFiltered,
}: PullRequestListFacts): PullRequestListView {
  if (!hasRepository) return 'no-repository'
  if (rowCount > 0) return 'rows'
  if (isFailed) return 'failed'
  if (isPending) return 'loading'
  if (isFiltered) return 'no-matches'
  if (counts && counts.open + counts.merged + counts.closed > 0) return 'empty-tab'
  return isScoped ? 'empty-scope' : 'unused'
}

/** A page is read by position in time, so one that moved in between can come twice. */
export function rowsOf(pages: WhiskersPullRequestList[] | undefined): WhiskersPullRequest[] {
  const rows = new Map<string, WhiskersPullRequest>()
  for (const page of pages ?? [])
    for (const pull of page.pullRequests) if (!rows.has(pull.id)) rows.set(pull.id, pull)
  return [...rows.values()]
}

/** By what each waits for. An empty band is left out; `null` when the worker names none. */
export function groupsOf(
  rows: WhiskersPullRequest[],
  bands: WhiskersPullRequestList['bands'],
): PullRequestGroup[] | null {
  if (!bands) return null
  return BANDS.map(({ key, label }) => {
    const own = rows.filter(({ band }) => (band ?? 'unread') === key)
    return { key, label, count: Math.max(bands[key], own.length), rows: own }
  }).filter((group) => group.rows.length > 0)
}

/** The repository's own name; with its owner where two could be called the same. */
export function arrivalEntry({ id, state, latest, updatedAt }: WhiskersPullRequest): ArrivalEntry {
  return {
    key: id,
    stamp: `${state}:${latest?.id}:${latest?.status}:${latest?.loopVerdict}`,
    at: updatedAt.getTime(),
  }
}

/**
 * What moved since the last answer to the same question. A row that was not there is news only when
 * it is newer than all that were: an older one just took a free place.
 */
export function arrivalsSince(
  previous: ArrivalMemory | null,
  { question, entries }: ArrivalMemory,
): Map<string, string> {
  if (previous?.question !== question) return new Map()
  const known = new Map(previous.entries.map(({ key, stamp }) => [key, stamp]))
  const newest = Math.max(0, ...previous.entries.map(({ at }) => at))
  return new Map(
    entries
      .filter(({ key, stamp, at }) => (known.has(key) ? known.get(key) !== stamp : at > newest))
      .map(({ key, stamp }) => [key, stamp]),
  )
}

/** The other tabs' matches in words, to say where to look: "2 merged and 1 closed". */
export function elsewhere(
  counts: WhiskersPullRequestList['counts'] | undefined,
  state: PullRequestState,
): { state: PullRequestState; count: number }[] {
  if (!counts) return []
  return (['open', 'merged', 'closed'] as const)
    .filter((other) => other !== state && counts[other] > 0)
    .map((other) => ({ state: other, count: counts[other] }))
}
