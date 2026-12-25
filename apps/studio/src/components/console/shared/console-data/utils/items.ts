import { formatInteger } from '@/components/shared/stats'
import type {
  WhiskersIssue,
  WhiskersLogPattern,
  WhiskersProject,
  WhiskersPullRequest,
  WhiskersReview,
} from '@/integrations/whiskers'
import { pullRequestUrl, slugOf } from '@/shared/github-url'
import { listedFacts, needsYou } from '../../../code-review/shared/review-model'
import type { ConsoleItem } from '../../console-model'
import { patternWords } from '../../log-pattern'
import { LOG_PATTERNS_READ } from '../values'

const projectLabel = (projectId: string, project: WhiskersProject | undefined): string =>
  project?.name ?? `project ${projectId}`

/** Whether it waits is the worker's to say: an issue asked for by id is only somebody's. */
export function issueToConsoleItem(
  issue: WhiskersIssue,
  project: WhiskersProject | undefined,
  isWaiting = issue.badges.length > 0,
): ConsoleItem {
  const scope = `project:${issue.projectId}`
  return {
    id: `${scope}/${issue.id}`,
    handle: issue.id.slice(0, 8),
    kind: 'error',
    triage: { scope, itemKind: 'issue', itemRef: issue.id },
    at: issue.lastSeen,
    title: issue.title,
    repository: project?.repository ?? null,
    projectId: issue.projectId,
    scopeLabel: projectLabel(issue.projectId, project),
    isWaiting,
    issue,
  }
}

/** What the head of its pane says about it. */
function reviewFacts(review: WhiskersReview) {
  const { owner, prNumber, additions, deletions } = review
  const hasSize = additions !== null || deletions !== null
  return {
    sourceId: review.id,
    url: pullRequestUrl(slugOf(review), prNumber),
    diff: hasSize ? `+${formatInteger(additions ?? 0)} −${formatInteger(deletions ?? 0)}` : '—',
    author: review.author ?? owner,
  }
}

/** An open pull request, by the review that says where it stands. Null while nobody reviewed it. */
export function pullToConsoleItem(pull: WhiskersPullRequest): ConsoleItem | null {
  const loop = listedFacts(pull)
  const review = loop.review ?? pull.latest
  if (!review) return null
  const slug = slugOf(pull)
  const handle = `#${pull.number}`
  const at = review.completedAt ?? review.createdAt
  return {
    id: `${slug}${handle}`,
    handle,
    kind: 'review',
    triage: { scope: slug, itemKind: 'review', itemRef: handle },
    at,
    title: pull.title ?? review.title ?? `${slug}${handle}`,
    repository: slug,
    scopeLabel: pull.repo,
    isWaiting: needsYou(pull),
    pull,
    loop,
    ...reviewFacts(review),
  }
}

/** Lines of a pattern in the hour that is still running. */
export const loggedThisHour = ({ hourly }: Pick<WhiskersLogPattern, 'hourly'>): number =>
  hourly.at(-1) ?? 0

/** One that only repeats the message of an issue is that issue's problem, not one more. */
export function logPatternToConsoleItem(
  pattern: WhiskersLogPattern,
  project: WhiskersProject | undefined,
): ConsoleItem {
  const scope = `project:${pattern.projectId}`
  return {
    id: `${scope}/log:${pattern.hash}`,
    handle: `log ${pattern.hash.slice(0, 6)}`,
    kind: 'log',
    triage: { scope, itemKind: 'log', itemRef: pattern.hash },
    at: pattern.lastSeen,
    title: patternWords(pattern.pattern),
    repository: project?.repository ?? null,
    projectId: pattern.projectId,
    scopeLabel: projectLabel(pattern.projectId, project),
    isWaiting: loggedThisHour(pattern) > 0 && !pattern.issueId,
    log: pattern,
  }
}

/** The list ends where the worker stopped, and its last pattern is still busy: others may be too. */
export function isPatternsCut(patterns: WhiskersLogPattern[]): boolean {
  const last = patterns.at(-1)
  return patterns.length >= LOG_PATTERNS_READ && !!last && loggedThisHour(last) > 0
}
