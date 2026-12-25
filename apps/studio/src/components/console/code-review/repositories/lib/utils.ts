import { DEFAULT_DOCS_PATHS, RepositoryWatchSchema } from '@code-whiskers/studio-domain'
import type { Repository, RepositoryChange } from '@/integrations/studio-api'
import type { WhiskersReviewedRepository } from '@/integrations/whiskers'
import { formatAgo } from '@/shared/format-date'
import { slugOf } from '@/shared/github-url'
import { upperFirst } from '@/shared/letter-case'
import { searchText } from '../../../shared/console-routing'
import type {
  RepositoryEntry,
  RepositoryFilter,
  RepositoryGroup,
  RepositoryListInput,
  RepositoryListView,
  RepositorySearch,
  RepositoryTab,
} from './types'
import { PATHS_SHOWN, UNSET_SEARCH } from './values'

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

export function tabCounts(repositories: Repository[]): Record<RepositoryTab, number> {
  const on = repositories.filter(({ isWatched }) => isWatched).length
  return { all: repositories.length, on, paused: repositories.length - on }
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
  const { isWatched, isDocsOnlySkipped, isAgentMergeAllowed } = repository
  return [
    isWatched ? 'Reviews on' : 'Reviews paused',
    isWatched && (isDocsOnlySkipped ? 'docs skipped' : 'docs too'),
    isAgentMergeAllowed ? 'agents may merge' : isWatched && 'only people merge',
  ]
    .filter(Boolean)
    .join(', ')
}

/** What a change came to, for the toast that can take it back. */
export function changeWords({ name }: Repository, change: RepositoryChange): string {
  if (change.docsPaths) return `What counts as docs in ${name} is saved`
  if (change.isWatched !== undefined) {
    return change.isWatched
      ? `Reviews are on for ${name}: its next push is read`
      : `Reviews are paused for ${name}: its next push gets no check`
  }
  if (change.isDocsOnlySkipped !== undefined) {
    return `Docs-only pushes to ${name} are ${change.isDocsOnlySkipped ? 'skipped' : 'read too'}`
  }
  return change.isAgentMergeAllowed ? `Agents may merge in ${name}` : `Only people merge in ${name}`
}

/** The settings a change touches, as they were: what Undo writes back. */
export function settingsBefore(repository: Repository, change: RepositoryChange): RepositoryChange {
  const { isWatched, isAgentMergeAllowed, isDocsOnlySkipped, docsPaths } = repository
  const settings = { isWatched, isAgentMergeAllowed, isDocsOnlySkipped, docsPaths }
  return Object.fromEntries(Object.entries(settings).filter(([key]) => key in change))
}

/** Each once, where it was typed last: the last pattern that matches a file decides. */
export function parseDocsPaths(text: string): string[] {
  const lines = text.split('\n').map((line) => line.trim())
  return lines.filter((line, index) => line && lines.lastIndexOf(line) === index)
}

/** The first thing studio would refuse, in its own words. */
export function docsPathsProblem(docsPaths: string[]): string | undefined {
  const { error } = RepositoryWatchSchema.safeParse({ docsPaths })
  return error?.issues[0]?.message
}

/** In the same order too, which decides what a pattern with `!` takes out. */
export const isSamePaths = (paths: readonly string[], others: readonly string[]): boolean =>
  paths.length === others.length && others.every((path, index) => path === paths[index])

export const isDefaultPaths = (paths: string[]): boolean => isSamePaths(paths, DEFAULT_DOCS_PATHS)

/** The first two, and "+2" for the others: a cell cuts the names, never how many there are. */
export function pathsShown(paths: string[]): { names: string; more: string | null } {
  const more = paths.length - PATHS_SHOWN
  return {
    names: paths.slice(0, PATHS_SHOWN).join(', ') || 'no pattern',
    more: more > 0 ? `+${more}` : null,
  }
}
