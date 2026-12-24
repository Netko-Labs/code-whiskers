import { formatInteger } from '@/components/shared/stats'
import type {
  WhiskersFinding,
  WhiskersPullRequestReviews,
  WhiskersReview,
} from '@/integrations/whiskers'
import {
  basisPush,
  findingsAsOf,
  newFindingCount,
  pushCoverage,
  type ReviewedFinding,
  shortSha,
  slugOf,
} from '../../shared/review-model'
import type {
  FindingFilter,
  OlderReviewNotice,
  ReviewPageData,
  SuggestionBlock,
  TimelinePush,
} from './types'

/** The pushes come newest first; the page reads as of the chosen one. */
export function reviewPageData(
  thread: WhiskersPullRequestReviews,
  selectedId: string,
  isDismissed: (finding: WhiskersFinding) => boolean,
): ReviewPageData | null {
  const { pushes, findings } = thread
  const selected = pushes.find((push) => push.id === selectedId)
  const latest = pushes[0]
  if (!selected || !latest) return null
  const basis = basisPush(pushes, selectedId)
  const done = pushes.filter((push) => push.status === 'completed')

  return {
    slug: slugOf(selected),
    selected,
    latest,
    basis,
    findings: basis ? findingsAsOf(pushes, findings, basis, isDismissed) : [],
    timeline: pushes.map((push) => ({
      push,
      coverage: pushCoverage(push.summary),
      newCount:
        push.status === 'completed'
          ? newFindingCount(
              push,
              done.find((prior) => prior.createdAt < push.createdAt),
              findings,
            )
          : 0,
      isSelected: push.id === selectedId,
    })),
    total: thread.total ?? pushes.length,
  }
}

/** A commit can have several reviews: one that was run again, or one that lost its worker. */
export function olderReviewNotice(
  selected: WhiskersReview,
  latest: WhiskersReview,
): OlderReviewNotice | null {
  if (selected.id === latest.id) return null
  return selected.headSha === latest.headSha
    ? { reading: 'Reading an earlier review of', newest: 'Newest review', newestSha: null }
    : {
        reading: 'Reading an older push,',
        newest: 'Newest push',
        newestSha: shortSha(latest.headSha),
      }
}

export function timelineLabel(timeline: TimelinePush[], total: number): string {
  if (total > timeline.length) return `The newest ${timeline.length} of ${total}`
  const reviewed = timeline.filter(({ push }) => push.status === 'completed').length
  return `${reviewed} reviewed${timeline.length === 1 ? '' : ', newest first'}`
}

export function visibleFindings(
  findings: ReviewedFinding[],
  { status, severity }: FindingFilter,
): ReviewedFinding[] {
  return findings.filter(
    (entry) =>
      (status === 'all' || entry.status === status) &&
      (severity === 'all' || entry.finding.severity === severity),
  )
}

/** The bar drops a tab or severity with its last finding, so neither may go on filtering. */
export function reachableFilter(
  findings: ReviewedFinding[],
  { status, severity }: FindingFilter,
): FindingFilter {
  const inStatus = visibleFindings(findings, { status, severity: 'all' })
  if (status !== 'open' && inStatus.length === 0) return { status: 'open', severity: 'all' }
  const hasSeverity = inStatus.some((entry) => entry.finding.severity === severity)
  return { status, severity: hasSeverity ? severity : 'all' }
}

const FENCE = /^```[\w-]*\n([\s\S]*?)\n?```\s*$/

/** Models fence suggestions half the time; the pane draws its own frame. */
export function suggestionBlock(suggestion: string): SuggestionBlock {
  const fenced = suggestion.trim().match(FENCE)
  const code = fenced?.[1] ?? suggestion.trim()
  return { code, isBlock: !!fenced || code.includes('\n') }
}

export function tokensLabel(input: number | null, output: number | null): string | null {
  if (input === null && output === null) return null
  return `${formatInteger(input ?? 0)} in · ${formatInteger(output ?? 0)} out`
}
