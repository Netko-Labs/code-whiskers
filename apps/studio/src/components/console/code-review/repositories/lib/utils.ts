import { RepositoryWatchSchema } from '@code-whiskers/studio-domain'
import { countOf } from '@/components/shared/stats'
import type { Repository, RepositoryChange } from '@/integrations/studio-api'
import type { WhiskersReviewedRepository } from '@/integrations/whiskers'
import { formatAgo } from '@/shared/format-date'
import { slugOf } from '@/shared/github-url'
import { upperFirst } from '@/shared/letter-case'
import { searchText } from '../../../shared/console-routing'
import type {
  PathListKey,
  RepositoryEntry,
  RepositoryFilter,
  RepositoryGroup,
  RepositoryListInput,
  RepositoryListView,
  RepositorySearch,
  RepositoryTab,
} from './types'
import { PATHS_ROOM, PATHS_SHOWN, UNSET_SEARCH } from './values'

export function parseRepositorySearch(input: Record<string, unknown>): RepositorySearch {
  return {
    ...UNSET_SEARCH,
    reviews: (['on', 'paused'] as const).find((tab) => tab === input.reviews),
    q: searchText(input.q),
  }
}

/** Joined in the browser: the repositories are studio's, the reviews the worker's. */
export function repositoryEntries(
  repositories: Repository[],
  reviewed: WhiskersReviewedRepository[] | undefined,
): RepositoryEntry[] {
  const last = new Map(reviewed?.map((place) => [slugOf(place).toLowerCase(), place.lastReview]))
  return repositories.map((repository) => {
    const slug = slugOf(repository)
    return {
      repository,
      slug,
      lastReview: reviewed && (last.get(slug.toLowerCase()) ?? null),
    }
  })
}

function isOnTab({ isWatched }: Repository, tab: RepositoryTab): boolean {
  return tab === 'all' || isWatched === (tab === 'on')
}

function matchesRepository({ slug, repository }: RepositoryEntry, query: string): boolean {
  const needle = query.trim().toLowerCase()
  return !needle || `${slug} ${repository.language ?? ''}`.toLowerCase().includes(needle)
}

/** The last pushed first, as on GitHub; a switch that is flipped moves no row. */
function byLastPush(a: RepositoryEntry, b: RepositoryEntry): number {
  return (
    (b.repository.pushedAt?.getTime() ?? 0) - (a.repository.pushedAt?.getTime() ?? 0) ||
    a.slug.localeCompare(b.slug)
  )
}

export function shownRepositories(
  entries: RepositoryEntry[],
  { tab, query }: RepositoryFilter,
): RepositoryEntry[] {
  return entries.filter(
    (entry) => isOnTab(entry.repository, tab) && matchesRepository(entry, query),
  )
}

/** How many each tab lists while this is searched for. */
export function tabCounts(
  entries: RepositoryEntry[],
  query: string,
): Record<RepositoryTab, number> {
  const count = (tab: RepositoryTab) => shownRepositories(entries, { tab, query }).length
  return { all: count('all'), on: count('on'), paused: count('paused') }
}

export function groupByOwner(entries: RepositoryEntry[]): RepositoryGroup[] {
  const byOwner = new Map<string, RepositoryEntry[]>()
  for (const entry of [...entries].sort(byLastPush)) {
    const { owner } = entry.repository
    byOwner.set(owner, [...(byOwner.get(owner) ?? []), entry])
  }
  return [...byOwner]
    .map(([owner, own]) => ({ owner, entries: own }))
    .sort((a, b) => a.owner.localeCompare(b.owner))
}

export function repositoryListView({
  shown,
  total,
  isFailed,
  isSearched,
  isScopeEmpty,
  hasOrganization,
}: RepositoryListInput): RepositoryListView {
  if (shown > 0) return 'rows'
  const unread = isFailed ? 'failed' : 'loading'
  if (total === undefined) return unread
  if (total > 0) return isSearched ? 'no-matches' : 'empty-tab'
  if (hasOrganization === undefined) return unread
  if (isScopeEmpty) return 'empty-scope'
  return hasOrganization ? 'none-given' : 'no-organization'
}

/** What GitHub says of it: "Private, TypeScript, pushed 2h ago". */
export function placeWords({ isPrivate, language, pushedAt }: Repository): string {
  const words = [isPrivate && 'private', language, pushedAt && `pushed ${formatAgo(pushedAt)}`]
    .filter(Boolean)
    .join(', ')
  return upperFirst(words)
}

/** The settings in one line, for a row without room for the switches. */
export function settingWords(repository: Repository): string {
  const { isWatched, isDocsOnlySkipped, unreviewedPaths, isAgentMergeAllowed } = repository
  const left = unreviewedPaths.length
  return [
    isWatched ? 'Reviews on' : 'Reviews paused',
    isWatched && (isDocsOnlySkipped ? 'docs skipped' : 'docs too'),
    isWatched && left > 0 && `${countOf(left, 'pattern')} not reviewed`,
    isAgentMergeAllowed ? 'agents may merge' : isWatched && 'only people merge',
  ]
    .filter(Boolean)
    .join(', ')
}

/** What a change came to, for the toast that can take it back. */
export function changeWords({ name }: Repository, change: RepositoryChange): string {
  if (change.docsPaths) return `What counts as docs in ${name} is saved`
  if (change.unreviewedPaths) {
    return `What is not reviewed in ${name} is saved: it counts from the next push or Re-run`
  }
  if (change.isWatched !== undefined) {
    return change.isWatched
      ? `Reviews are on for ${name}: its next push is read, an earlier one when somebody asks`
      : `Reviews are paused for ${name}: its next push passes unread`
  }
  if (change.isDocsOnlySkipped !== undefined) {
    return `Docs-only pushes to ${name} are ${change.isDocsOnlySkipped ? 'skipped' : 'read too'}`
  }
  return change.isAgentMergeAllowed ? `Agents may merge in ${name}` : `Only people merge in ${name}`
}

/** The settings a change touches, as they were: what Undo writes back. */
export function settingsBefore(repository: Repository, change: RepositoryChange): RepositoryChange {
  const { isWatched, isAgentMergeAllowed, isDocsOnlySkipped, docsPaths, unreviewedPaths } =
    repository
  const settings = {
    isWatched,
    isAgentMergeAllowed,
    isDocsOnlySkipped,
    docsPaths,
    unreviewedPaths,
  }
  return Object.fromEntries(Object.entries(settings).filter(([key]) => key in change))
}

/** Whether these settings are what the repository has; in a list the order counts. */
export function isStanding(repository: Repository, settings: RepositoryChange): boolean {
  const now = { ...settings, ...settingsBefore(repository, settings) }
  return JSON.stringify(now) === JSON.stringify(settings)
}

/** Each once, where it was typed last: the last pattern that matches a file decides. */
export function parsePathList(text: string): string[] {
  const lines = text.split('\n').map((line) => line.trim())
  return lines.filter((line, index) => line && lines.lastIndexOf(line) === index)
}

/** The first thing studio would refuse, in its own words. */
export function pathListProblem(list: PathListKey, paths: string[]): string | undefined {
  const { error } = RepositoryWatchSchema.safeParse({ [list]: paths })
  return error?.issues[0]?.message
}

/** In the same order too, which decides what a pattern with `!` takes out. */
export const isSamePaths = (paths: readonly string[], others: readonly string[]): boolean =>
  paths.length === others.length && others.every((path, index) => path === paths[index])

/** `packages/…/meta/**`: folders in the middle give way, because its end says what a pattern is about. */
function foldedPath(path: string): string {
  const [first, , ...rest] = path.split('/')
  if (path.length <= PATHS_ROOM || rest.length === 0) return path
  const folded = rest.map((_, from) => [first, '…', ...rest.slice(from)].join('/'))
  return folded.find(({ length }) => length <= PATHS_ROOM) ?? folded.at(-1) ?? path
}

/** The first or two, and "+2" for the others: a cell cuts a name, never how many there are. */
export function pathsShown(paths: string[], none: string): { names: string; more: string | null } {
  const first = paths.slice(0, PATHS_SHOWN).map(foldedPath)
  const names = first.join(', ').length > PATHS_ROOM ? first.slice(0, 1) : first
  const more = paths.length - names.length
  return { names: names.join(', ') || none, more: more > 0 ? `+${more}` : null }
}

/** Why a list is not saved yet: its writer has not seen the one it would replace. */
export function changedMeanwhile(stored: string[]): string {
  const { names, more } = pathsShown(stored, 'no pattern')
  const held = [names, more].filter(Boolean).join(' ')
  return `This list was changed while you edited it. It now has ${held}. Save again to replace it.`
}
