import type { RecentTriageActivity } from '@/integrations/studio-api'
import type { WhiskersReview } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import { isUuid } from '@/shared/uuid'
import { repositoryName, type ScopedSubject } from '../../../shared/console-scope'
import { shortRelease } from '../../../shared/issue-lifecycle'
import { patternWords } from '../../../shared/log-pattern'
import { reviewRing, whiskersActRing } from '../../../shared/ring-state'
import type { FeedEntry, FeedSources, FeedSubject } from '../types'
import { PERSON_VERBS, REVIEW_VERBS, WHISKERS_VERBS } from '../values'

const PROJECT_SCOPE = /^project:(.+)$/

export function activityIssueIds(activity: RecentTriageActivity[]): string[] {
  const ids = activity
    .filter((entry) => entry.itemKind === 'issue' && isUuid(entry.itemRef))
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

const nameOf = ({ repo, title }: WhiskersReview) =>
  title ? { place: repo, subject: title } : { place: null, subject: repo }

/** For what is gone, and for all of it while the worker is silent. */
function unnamed(what: string, entry: RecentTriageActivity, { projects }: FeedSources): string {
  const { projectId } = activitySubject(entry)
  const project = projects.find(({ id }) => id === projectId)
  return project ? `${what} in ${project.name}` : what
}

function patternSubject(entry: RecentTriageActivity, sources: FeedSources): FeedSubject {
  const { projectId } = activitySubject(entry)
  const pattern = sources.patterns.find(
    (one) => one.projectId === projectId && one.hash === entry.itemRef,
  )
  return {
    reference: null,
    place: null,
    subject: pattern ? patternWords(pattern.pattern) : unnamed('A log pattern', entry, sources),
    link: pattern ? { kind: 'logs', pattern } : null,
  }
}

function subjectOf(entry: RecentTriageActivity, sources: FeedSources): FeedSubject {
  const { itemKind, itemRef, scope } = entry
  if (itemKind === 'log') return patternSubject(entry, sources)
  if (itemKind === 'issue') {
    const subject = sources.titles.get(itemRef) ?? unnamed('An issue', entry, sources)
    return { reference: null, place: null, subject, link: { kind: 'issue', issueId: itemRef } }
  }
  const review = sources.reviews.find(
    (candidate) => slugOf(candidate) === scope && `#${candidate.prNumber}` === itemRef,
  )
  if (!review) {
    const subject = `${repositoryName(scope)} ${itemRef}`
    return { reference: null, place: null, subject, link: null }
  }
  return {
    reference: itemRef,
    ...nameOf(review),
    link: { kind: 'review', reviewId: review.id },
  }
}

function activityEntry(entry: RecentTriageActivity, sources: FeedSources): FeedEntry {
  const isWhiskers = entry.actorUserId === null
  const release = entry.data?.release
  const { reference, ...about } = subjectOf(entry, sources)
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
    ring: isWhiskers ? whiskersActRing(entry.kind) : null,
    ...about,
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
    ...nameOf(review),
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
