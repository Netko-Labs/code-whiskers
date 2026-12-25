import { quoteOf } from '@/components/shared/empty-state'
import { nounFor } from '@/components/shared/stats'
import type {
  WhiskersHotspot,
  WhiskersHotspotPullRequest,
  WhiskersSeverityCounts,
} from '@/integrations/whiskers'
import { FACT_DOT } from '@/shared/facts'
import { pathInUrl } from '@/shared/github-url'
import { searchText } from '../../../shared/console-routing'
import { repositoryName } from '../../../shared/console-scope'
import { SEVERITY_ORDER, SEVERITY_RANK } from '../../shared/review-model'
import type {
  CodebaseMapFacts,
  CodebaseMapSearch,
  CodebaseMapView,
  MapFilter,
  SeverityTicks,
} from './types'
import { TICK_HEIGHT, TICKS_HEIGHT, UNSET_SEARCH } from './values'

export function parseCodebaseMapSearch(input: Record<string, unknown>): CodebaseMapSearch {
  return {
    ...UNSET_SEARCH,
    blocking: searchText(input.blocking) === '1' ? '1' : undefined,
    q: searchText(input.q),
  }
}

export function matchesFilter(
  spot: WhiskersHotspot,
  { isBlockingOnly, query }: MapFilter,
): boolean {
  if (isBlockingOnly && spot.critical + spot.high === 0) return false
  const needle = query.trim().toLowerCase()
  const text = [spot.repository, spot.directory, ...spot.owners].join(' ').toLowerCase()
  return !needle || text.includes(needle)
}

export function codebaseMapView({
  shown,
  total,
  isFailed,
  reach,
  isScoped,
}: CodebaseMapFacts): CodebaseMapView {
  if (reach === 'none') return 'no-repository'
  if (reach === 'failed') return 'failed'
  if (shown > 0) return 'rows'
  if (total === undefined) return isFailed ? 'failed' : 'loading'
  if (total > 0) return 'no-matches'
  return isScoped ? 'empty-scope' : 'unused'
}

/** A search by owner has no last word before GitHub named them all. */
export function unsureNoMatch(query: string, areOwnersKnown: boolean): string | undefined {
  if (areOwnersKnown || !query.trim()) return undefined
  return `No directory matches ${quoteOf(query)} yet: GitHub has not named every owner.`
}

/** One tick per finding, side by side from the left, the worst first. */
export function severityTicks(counts: WhiskersSeverityCounts): SeverityTicks[] {
  let taken = 0
  return SEVERITY_ORDER.filter((severity) => counts[severity] > 0).map((severity) => {
    const first = taken
    taken += counts[severity]
    const ticks = Array.from(
      { length: counts[severity] },
      (_, index) => `M${first + index + 0.5} ${TICKS_HEIGHT}v-${TICK_HEIGHT[severity]}`,
    )
    return { severity, path: ticks.join('') }
  })
}

/** "2 critical, 5 low": what the ticks say to whoever does not see them. */
export function severityWords(counts: WhiskersSeverityCounts): string {
  return SEVERITY_ORDER.filter((severity) => counts[severity] > 0)
    .map((severity) => `${counts[severity]} ${severity}`)
    .join(', ')
}

export const directoryLabel = (directory: string): string =>
  directory === '.' ? 'Root folder' : `${directory}/`

/**
 * Which repository, unless the scope has said it, and who looks after the directory: nobody is only
 * said once it was read. Never empty, or the row would grow when the owners arrive.
 */
export function placeWords(
  { repository, owners, isOwnerKnown }: WhiskersHotspot,
  label: string | null,
): string {
  const nobody = label ? 'no owner' : 'No owner'
  const owner = owners.length > 0 ? owners.join(', ') : isOwnerKnown ? nobody : null
  return [label, owner].filter(Boolean).join(FACT_DOT) || repositoryName(repository)
}

export function treeUrl({
  repository,
  directory,
}: Pick<WhiskersHotspot, 'repository' | 'directory'>): string {
  const path = directory === '.' ? '' : pathInUrl(directory)
  return `https://github.com/${repository}/tree/HEAD/${path}`
}

/** The directory is said by the row the finding is under. */
export const fileIn = (directory: string, file: string): string =>
  file.startsWith(`${directory}/`) ? file.slice(directory.length + 1) : file

const openIn = ({ findings }: WhiskersHotspotPullRequest): number =>
  findings.filter(({ isOpen }) => isOpen).length

/** What still waits first: pull requests with open findings, and in each of them those, worst first. */
export function openFirst(pulls: WhiskersHotspotPullRequest[]): WhiskersHotspotPullRequest[] {
  return pulls
    .map((pull) => ({
      ...pull,
      findings: [...pull.findings].sort(
        (a, b) =>
          Number(b.isOpen) - Number(a.isOpen) ||
          SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity],
      ),
    }))
    .sort((a, b) => Number(openIn(b) > 0) - Number(openIn(a) > 0))
}

/** "2 of 5 still open", or that none is. */
export function openWords(pulls: WhiskersHotspotPullRequest[]): string {
  const total = pulls.reduce((sum, { findings }) => sum + findings.length, 0)
  const open = pulls.reduce((sum, pull) => sum + openIn(pull), 0)
  if (open === 0) return total === 1 ? 'It is settled' : `All ${total} are settled`
  if (open === total) return total === 1 ? 'It is still open' : `All ${total} are still open`
  return `${open} of ${total} ${nounFor(total, 'finding')} still open`
}
