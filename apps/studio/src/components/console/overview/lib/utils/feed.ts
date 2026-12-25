import type { RecentTriageActivity } from '@/integrations/studio-api'
import type { WhiskersReview } from '@/integrations/whiskers'
import { repositoryName, type ScopedSubject } from '../../../shared/console-scope'
import { shortRelease } from '../../../shared/issue-lifecycle'
import { patternWords } from '../../../shared/log-pattern'
import { reviewRing, whiskersActRing } from '../../../shared/ring-state'
import type { FeedEntry, FeedSources, FeedSubject } from '../types'
import { PERSON_VERBS, REVIEW_VERBS, WHISKERS_VERBS } from '../values'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PROJECT_SCOPE = /^project:(.+)$/

const slugOf = (review: Pick<WhiskersReview, 'owner' | 'repo'>) => `${review.owner}/${review.repo}`

export function activityIssueIds(activity: RecentTriageActivity[]): string[] {
  const ids = activity
    .filter((entry) => entry.itemKind === 'issue' && UUID.test(entry.itemRef))
    .map((entry) => entry.itemRef)
  return [...new Set(ids)].sort()
}

/** What a decision was about, for the scope picker: an issue's project or a review's repository. */
export function activitySubject({ scope }: Pick<RecentTriageActivity, 'scope'>): ScopedSubject {
  const projectId = scope.match(PROJECT_SCOPE)?.[1]
  return projectId ? { projectId } : { repository: scope }
}

function personVerb({ kind, data, actorUserId }: RecentTriageActivity): string {
  if (kind !== 'assigned') return PERSON_VERBS[kind] ?? kind.replaceAll('_', ' ')
  if (data?.assigneeUserId === null) return 'unassigned'
  if (data?.assigneeUserId === actorUserId) return 'picked up'
  return typeof data?.assigneeName === 'string' ? `assigned ${data.assigneeName} to` : 'assigned'
}

const titleOf = (review: WhiskersReview) => [review.repo, review.title].filter(Boolean).join(' · ')

function patternSubject(
  { scope, itemRef }: RecentTriageActivity,
  { patterns, projects }: FeedSources,
): FeedSubject {
  const projectId = scope.match(PROJECT_SCOPE)?.[1]
  const pattern = patterns.find((one) => one.projectId === projectId && one.hash === itemRef)
  const project = projects.find(({ id }) => id === projectId)
  const unnamed = ['A log pattern', project?.name].filter(Boolean).join(' in ')
  return {
    reference: null,
    subject: pattern ? patternWords(pattern.pattern) : unnamed,
    link: pattern ? { kind: 'logs', pattern } : null,
  }
}

function subjectOf(entry: RecentTriageActivity, sources: FeedSources): FeedSubject {
  const { itemKind, itemRef, scope } = entry
  if (itemKind === 'log') return patternSubject(entry, sources)
  if (itemKind === 'issue') {
    const subject = sources.titles.get(itemRef) ?? `issue ${itemRef.slice(0, 8)}`
    return { reference: null, subject, link: { kind: 'issue', issueId: itemRef } }
  }
  const review = sources.reviews.find(
    (candidate) => slugOf(candidate) === scope && `#${candidate.prNumber}` === itemRef,
  )
  if (!review)
    return { reference: null, subject: `${repositoryName(scope)} ${itemRef}`, link: null }
  return {
    reference: itemRef,
    subject: titleOf(review),
    link: { kind: 'review', reviewId: review.id },
  }
}

function activityEntry(entry: RecentTriageActivity, sources: FeedSources): FeedEntry {
  const isWhiskers = entry.actorUserId === null
  const release = entry.data?.release
  const { reference, subject, link } = subjectOf(entry, sources)
  return {
    id: `activity:${entry.id}`,
    at: entry.createdAt,
    person: isWhiskers
      ? null
      : { name: entry.actorName ?? 'Former member', image: entry.actorImage },
    verb: isWhiskers
      ? (WHISKERS_VERBS[entry.kind] ?? entry.kind.replaceAll('_', ' '))
      : personVerb(entry),
    reference:
      isWhiskers && typeof release === 'string' ? `in ${shortRelease(release)}` : reference,
    subject,
    ring: isWhiskers ? whiskersActRing(entry.kind) : null,
    link,
  }
}

function reviewEntry(review: WhiskersReview): FeedEntry | null {
  if (review.status !== 'completed' && review.status !== 'failed') return null
  const verdict = review.status === 'failed' ? 'failed' : (review.verdict ?? 'comment')
  return {
    id: `review:${review.id}`,
    at: review.completedAt ?? review.createdAt,
    person: null,
    verb: REVIEW_VERBS[verdict],
    reference: `#${review.prNumber}`,
    subject: titleOf(review),
    ring: reviewRing(review),
    link: { kind: 'review', reviewId: review.id },
  }
}

/** Humans' decisions, whiskers' regressions and finished reviews, as one newest-first stream. */
export function toFeedEntries(sources: FeedSources, limit: number): FeedEntry[] {
  return [
    ...sources.activity.map((entry) => activityEntry(entry, sources)),
    ...sources.reviews.flatMap((review) => reviewEntry(review) ?? []),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit)
}
