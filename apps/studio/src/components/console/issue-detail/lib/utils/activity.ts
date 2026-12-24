import { countOf } from '@/components/shared/stats'
import type { TriageActivity } from '@/integrations/studio-api'
import { formatUntil, shortRelease } from '../../../shared/issue-lifecycle'
import type { RingSpec } from '../../../shared/ring-state'
import type { ActivityData, ActivityView } from '../types'
import { FORMER_MEMBER, SYSTEM_ACTOR } from '../values'

const SYSTEM_RINGS: Record<string, RingSpec> = {
  regressed: { state: 'broken', tone: 'error', label: 'Came back' },
  resolved: { state: 'closed', tone: 'resolved', label: 'Resolved' },
}
const SEEN_AGAIN: RingSpec = { state: 'open', tone: 'warning', label: 'Open again' }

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
  const until = text(data, 'until')
  if (mode === 'until' && until) return `snoozed this until ${formatUntil(new Date(until), at)}`
  return 'archived this'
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
      return 'brought it back: what it was archived for happened'
    case 'assigned':
      return assignedText(data, actorUserId)
    case 'commented':
      return 'commented'
    default:
      return kind.replaceAll('_', ' ')
  }
}

/** Who did what, and when. */
export function activityView(entry: TriageActivity): ActivityView {
  const isSystem = entry.actorUserId === null && entry.actorName === null
  return {
    id: entry.id,
    who: isSystem ? SYSTEM_ACTOR : (entry.actorName ?? FORMER_MEMBER),
    image: entry.actorImage,
    ring: isSystem ? (SYSTEM_RINGS[entry.kind] ?? SEEN_AGAIN) : null,
    text: activityText(entry),
    body: entry.kind === 'commented' ? entry.body : null,
    at: entry.createdAt,
  }
}

/** The newest decision is the one that counts, so it comes first. */
export function newestFirst(entries: TriageActivity[]): TriageActivity[] {
  return [...entries].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}
