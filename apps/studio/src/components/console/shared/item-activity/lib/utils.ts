import { countOf } from '@/components/shared/stats'
import type { TriageActivity } from '@/integrations/studio-api'
import { formatUntil, shortRelease } from '../../issue-lifecycle'
import { whiskersActRing } from '../../ring-state'
import type { ActivityData, ActivityView } from './types'
import { FORMER_MEMBER, SYSTEM_ACTOR } from './values'

function text(data: ActivityData, key: string): string | null {
  const value = data?.[key]
  return typeof value === 'string' && value ? value : null
}

function count(data: ActivityData, key: string): number | null {
  const value = data?.[key]
  return typeof value === 'number' ? value : null
}

function archivedText(data: ActivityData, at: Date): string {
  const mode = text(data, 'mode')
  const amount = count(data, 'count')
  if (mode === 'forever') return 'archived this forever'
  if (mode === 'events' && amount !== null)
    return `archived this until ${countOf(amount, 'more event')}`
  if (mode === 'users' && amount !== null)
    return `archived this until ${countOf(amount, 'more user')}`
  return mode === 'until' ? snoozedText(data, at) : 'archived this'
}

function snoozedText(data: ActivityData, at: Date): string {
  const until = text(data, 'until')
  return until ? `snoozed this until ${formatUntil(new Date(until), at)}` : 'snoozed this'
}

function assignedText(data: ActivityData, actorUserId: string | null): string {
  const name = text(data, 'assigneeName')
  if (actorUserId && data?.assigneeUserId === actorUserId) return 'took this'
  if (name) return `assigned this to ${name}`
  return data?.assigneeUserId === null ? 'unassigned this' : 'assigned this'
}

function activityText({ kind, data, createdAt, actorUserId }: TriageActivity): string {
  const release = text(data, 'release')
  switch (kind) {
    case 'resolved': {
      if (text(data, 'mode') !== 'next_release') return 'resolved this'
      return `resolved this in the ${release ? `release after ${shortRelease(release)}` : 'next release'}`
    }
    case 'unresolved':
      return 'reopened this'
    case 'archived':
      return archivedText(data, createdAt)
    case 'regressed':
      return release ? `saw it again in ${shortRelease(release)}` : 'saw it again'
    case 'unarchived':
      return `brought it back: ${text(data, 'eventId') ? 'what it was archived for happened' : 'the snooze was over'}`
    case 'assigned':
      return assignedText(data, actorUserId)
    case 'commented':
      return 'commented'
    case 'done':
      return 'marked this as done'
    case 'snoozed':
      return snoozedText(data, createdAt)
    case 'moved_back':
      return 'moved this back to the inbox'
    case 'deleted':
      return 'deleted this'
    default:
      return kind.replaceAll('_', ' ')
  }
}

/** Who did what, and when. `level` is the issue's own, for the ring of what nobody did. */
export function activityView(entry: TriageActivity, level?: string): ActivityView {
  const isSystem = entry.actorUserId === null && entry.actorName === null
  return {
    who: isSystem ? SYSTEM_ACTOR : (entry.actorName ?? FORMER_MEMBER),
    image: entry.actorImage,
    ring: isSystem ? whiskersActRing(entry.kind, level) : null,
    text: activityText(entry),
    body: entry.kind === 'commented' ? entry.body : null,
    at: entry.createdAt,
  }
}

/** The draft after a comment failed: its text, ahead of what was typed while it was on its way. */
export function withUnposted(comment: string, typed = ''): string {
  return typed.trim() ? `${comment}\n\n${typed}` : comment
}

/** The newest decision is the one that counts, so it comes first. */
export function newestFirst(entries: TriageActivity[]): TriageActivity[] {
  return [...entries].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}
