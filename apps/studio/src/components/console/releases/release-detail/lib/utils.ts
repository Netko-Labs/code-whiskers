import { countOf, formatInteger } from '@/components/shared/stats'
import type {
  ReleaseIssueList,
  WhiskersIssue,
  WhiskersReleaseCommit,
  WhiskersReleaseDetail,
} from '@/integrations/whiskers'
import { formatNames } from '@/shared/format-names'
import { searchText } from '../../../shared/console-routing'
import { placesOf } from '../../shared/release-places'
import { COMMIT_PREVIEW } from './constants'
import type { IssueTotals, ReleaseSearch, ReleaseSearchInput } from './types'
import { ISSUE_LISTS } from './values'

export function parseReleaseSearch(search: ReleaseSearchInput): ReleaseSearch {
  return { project: searchText(search.project) ?? '' }
}

/** The first page of one list; an older worker sends no more than that. */
export function firstIssuesOf(
  detail: WhiskersReleaseDetail,
  list: ReleaseIssueList,
): WhiskersIssue[] {
  if (list === 'new') return detail.newIssues
  return list === 'regressed' ? detail.regressedIssues : detail.resolvedIssues
}

export function issueTotalsOf(detail: WhiskersReleaseDetail, list: ReleaseIssueList): IssueTotals {
  const { stats } = detail
  // How many of these are open is the page's first sentence already.
  if (list === 'new') return { total: stats.newIssues }
  if (list === 'regressed') {
    return {
      total: stats.regressedIssues ?? detail.regressedIssues.length,
      open: stats.openRegressedIssues,
    }
  }
  return { total: stats.resolvedIssues ?? detail.resolvedIssues.length }
}

/** `3 issues, 2 still open`: the number a list carries beside its name. */
export function totalsLabel({ total, open }: IssueTotals): string {
  const issues = countOf(total, 'issue')
  if (open === undefined) return issues
  if (open === 0) return `${issues}, none still open`
  if (open < total) return `${issues}, ${formatInteger(open)} still open`
  return total === 1 ? `${issues}, still open` : `${issues}, all still open`
}

/** What it did not do, in one line: an empty section for each is louder than the ones that matter. */
export function quietSentence(quiet: ReleaseIssueList[]): string | null {
  if (quiet.length === 0) return null
  const parts = quiet.map((list, index) =>
    [index === 0 ? 'No issue' : 'none', ISSUE_LISTS[list].none].join(' '),
  )
  return `${formatNames(parts)}.`
}

/** Did it break something? The page's answer, before its evidence. */
export function outcomeSentence({ stats }: Pick<WhiskersReleaseDetail, 'stats'>): string {
  const { newIssues, openNewIssues: open, openRegressedIssues: returned = 0 } = stats
  const cameBack = returned > 0 ? `${countOf(returned, 'issue')} came back in it` : null
  if (newIssues === 0) return cameBack ? `${cameBack}.` : 'Nothing new broke in it.'
  const it = cameBack ? `${cameBack}, and it` : 'It'
  const brought = `${it} brought ${countOf(newIssues, 'new issue')}`
  if (open === undefined) return `${brought}.`
  if (newIssues === 1 && open === 1) return `${brought}, still open.`
  const left = open === 0 ? 'none' : open === newIssues ? 'all' : formatInteger(open)
  return `${brought}, ${left} still open.`
}

/** Is it out? */
export function whereSentence({ environments }: Pick<WhiskersReleaseDetail, 'environments'>) {
  const places = placesOf(environments)
  if (places.length === 0) return 'No deploy or event says where it runs.'
  return `${places.map(({ text }, index) => (index > 0 ? text.toLowerCase() : text)).join(', ')}.`
}

/** CI names the page of a deploy; where that page is says more than "open". */
export const hostOf = (url: string): string => /^https?:\/\/([^/?#]+)/.exec(url)?.[1] ?? url

/** The newest few, and any commit that touched code a new issue runs through. */
export function commitPreviewOf(commits: WhiskersReleaseCommit[]): WhiskersReleaseCommit[] {
  return commits.filter(
    (commit, index) => index < COMMIT_PREVIEW || commit.suspectIssueIds.length > 0,
  )
}

/** Rows move between pages while counts change; each is drawn once, where it comes first. */
export function uniqueById<TRow extends { id: string }>(rows: TRow[]): TRow[] {
  return [...new Map(rows.map((row) => [row.id, row])).values()]
}
