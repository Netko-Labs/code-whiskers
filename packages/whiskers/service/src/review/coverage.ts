import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { IncompleteReview, Review } from '@code-whiskers/whiskers-domain'
import { callBot } from '../shared/bot'
import { isUnlistedRest } from './files-diff'
import type { ReviewCoverage, UnreadReason } from './render'

const PARTIAL_PREFIX = 'Partial review'
const PARTIAL_COUNTS = /^Partial review — (\d+) of (\d+) sections/
const UNREAD_PREFIX = 'Not read in full: '
const MAX_NAMED = 10
const MAX_LISTED = 50

const REASON: Record<UnreadReason, string> = {
  failed: 'no answer from the model',
  too_long: 'too long',
}

export function isWhole({ reviewed, total }: ReviewCoverage): boolean {
  return reviewed === total
}

/** Nothing failed, so another review would leave the same files unread. */
export function isOnlyTooLong({ unread }: ReviewCoverage): boolean {
  return unread.length > 0 && unread.every(({ reason }) => reason === 'too_long')
}

/** What gets the missing sections read, or the merge on its way without them. */
export function unreadNextStep({ reason, files }: IncompleteReview): string {
  if (reason !== 'too_long') return `push again or comment \`${callBot('review')}\` to get it read`
  const page = new URL('/console/repositories', whiskersEnvConfig.app.webBaseUrl)
  // No pattern can name what GitHub itself does not.
  const then = files.some(isUnlistedRest)
    ? ', and the check stays red until the change is smaller'
    : `, then list it as not reviewed under [Repositories](${page}) in CodeWhiskers and press Re-run on the check`
  return `a person has to read what is missing${then}`
}

/**
 * The files a review did not read whole, once each, as they are stored. What GitHub does not list
 * stands first: it decides what comes next, and most readers of a long list see only its start.
 */
export function unreadPaths({ unread }: ReviewCoverage): string[] {
  const paths = [...new Set(unread.map(({ file }) => file))]
  return paths.toSorted((a, b) => Number(isUnlistedRest(b)) - Number(isUnlistedRest(a)))
}

/** The same for whoever acts on the review; null when it read everything. */
export function incompleteOf(coverage: ReviewCoverage): IncompleteReview | null {
  if (isWhole(coverage)) return null
  const paths = unreadPaths(coverage)
  const files = paths.slice(0, MAX_LISTED)
  const more = paths.length - files.length
  return {
    skipped: coverage.total - coverage.reviewed,
    total: coverage.total,
    reason: isOnlyTooLong(coverage) ? 'too_long' : 'no_answer',
    files,
    ...(more > 0 && { more_files: more }),
  }
}

/** `src/big.ts (too long), src/api.ts (no answer from the model)`, or '' when none is named. */
export function unreadList(coverage: ReviewCoverage, nameOf = (file: string) => file): string {
  const paths = unreadPaths(coverage)
  const named = paths.slice(0, MAX_NAMED).map((path) => {
    const reasons = coverage.unread.filter(({ file }) => file === path).map(({ reason }) => reason)
    return `${nameOf(path)} (${REASON[reasons.includes('failed') ? 'failed' : 'too_long']})`
  })
  const more = paths.length - named.length
  return more > 0 ? `${named.join(', ')} and ${more} more` : named.join(', ')
}

/**
 * A review that skipped sections says so in its summary, first line first: readers see it in the
 * console, and the next push does not trust it as a base.
 */
export function partialSummary(summary: string, coverage: ReviewCoverage): string {
  const skipped = coverage.total - coverage.reviewed
  const names = unreadList(coverage)
  return [
    `${PARTIAL_PREFIX} — ${skipped} of ${coverage.total} sections could not be reviewed.`,
    names && `${UNREAD_PREFIX}${names}.`,
    summary,
  ]
    .filter(Boolean)
    .join('\n')
}

export function isPartialSummary(summary: string | null): boolean {
  return summary?.startsWith(PARTIAL_PREFIX) ?? false
}

/** What a stored review covered. Only the summary says how much, and why a file went unread. */
export function coverageOf({
  summary,
  unreadFiles,
}: Pick<Review, 'summary' | 'unreadFiles'>): ReviewCoverage {
  if (!isPartialSummary(summary)) return { reviewed: 1, total: 1, unread: [] }
  const [first = '', names = ''] = (summary ?? '').split('\n')
  const [, missed, total] = PARTIAL_COUNTS.exec(first) ?? []
  const sections = Number(total ?? 1)
  return {
    reviewed: sections - Number(missed ?? 1),
    total: sections,
    unread: unreadFiles.map((file) => ({
      file,
      reason: names.includes(`${file} (${REASON.failed})`) ? 'failed' : 'too_long',
    })),
  }
}

/** What the change does, without the lines `partialSummary` put above it. */
export function withoutCoverage(summary: string): string {
  if (!isPartialSummary(summary)) return summary
  const [, ...rest] = summary.split('\n')
  return (rest[0]?.startsWith(UNREAD_PREFIX) ? rest.slice(1) : rest).join('\n')
}

/**
 * Whether the next push may be read as what changed since this review. A partial one is a base only
 * when reading the whole again would miss all it missed: `missed` is still too long, or left out.
 */
export function isBase(
  review: Pick<Review, 'summary' | 'unreadFiles'>,
  missed: readonly string[],
): boolean {
  if (!isPartialSummary(review.summary)) return true
  return review.unreadFiles.length > 0 && review.unreadFiles.every((file) => missed.includes(file))
}
