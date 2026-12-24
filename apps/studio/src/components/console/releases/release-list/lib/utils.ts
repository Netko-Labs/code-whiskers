import type { ProjectScope, WhiskersRelease } from '@/integrations/whiskers'
import { searchText } from '../../../shared/console-routing'
import type { ConsoleScope } from '../../../shared/console-scope'
import { LEGACY_NEW_ISSUES_TAB } from './constants'
import type {
  ReadOutcome,
  ReleaseListSearch,
  ReleaseListSearchInput,
  ReleaseOutcome,
} from './types'

/** `a,b` in the URL; nothing means no filter applies. */
export function listOf(value: string | undefined): string[] {
  return value ? value.split(',').filter(Boolean) : []
}

/** Adds or removes one value; an emptied list leaves the URL. */
export function toggled(value: string | undefined, item: string): string | undefined {
  const list = listOf(value)
  const next = list.includes(item) ? list.filter((one) => one !== item) : [...list, item]
  return next.length > 0 ? next.join(',') : undefined
}

export function parseReleaseListSearch(search: ReleaseListSearchInput): ReleaseListSearch {
  const isOpenOnly = search.show === 'open' || Number(search.tab) === LEGACY_NEW_ISSUES_TAB
  return {
    show: isOpenOnly ? 'open' : undefined,
    environment: searchText(search.environment),
    project: searchText(search.project),
    q: searchText(search.q),
    tab: undefined,
  }
}

export const hasFilters = (search: ReleaseListSearch): boolean =>
  Boolean(search.environment || search.project || search.q)

/** Less than every release: a filter, or the tab for the ones with open issues. */
export const isNarrowed = (search: ReleaseListSearch): boolean =>
  Boolean(search.show) || hasFilters(search)

/** The page's own project filter never reaches past the console's scope. */
export function projectIdsOf(scope: ConsoleScope, project: string | undefined): ProjectScope {
  const picked = listOf(project)
  if (picked.length === 0) return scope.projectIds
  return scope.projectIds ? picked.filter((id) => scope.projectIds?.includes(id)) : picked
}

const isUnread = ({ data, isError }: ReadOutcome): boolean => isError && !data

/** No rows is an answer only once the projects are known: they say what a repository covers. */
export const isListFailed = (pages: ReadOutcome, projects: ReadOutcome, rows: number): boolean =>
  isUnread(pages) || (rows === 0 && isUnread(projects))

/** What a release did, said shortly: what came back in it, then what it brought. Never empty. */
export function outcomesOf(release: WhiskersRelease): ReleaseOutcome[] {
  const { newIssues, openNewIssues: open = newIssues, openRegressedIssues: returned = 0 } = release
  const outcomes: ReleaseOutcome[] = []
  if (returned > 0) outcomes.push({ text: `${returned} came back`, isOpen: true })
  if (open > 0 && open === newIssues) {
    outcomes.push({ text: `${open} new ${open === 1 ? 'issue' : 'issues'}`, isOpen: true })
  } else if (open > 0) {
    outcomes.push({ text: `${newIssues} new, ${open} open`, isOpen: true })
  } else if (newIssues > 0) {
    outcomes.push({ text: `${newIssues} new, none open`, isOpen: false })
  } else if (returned === 0) {
    outcomes.push({ text: 'Nothing new', isOpen: false })
  }
  return outcomes
}

/** One scale for every row, or a quiet release looks as busy as a bad one. */
export const busiestDayOf = (releases: WhiskersRelease[]): number =>
  Math.max(0, ...releases.flatMap((release) => release.trend))
