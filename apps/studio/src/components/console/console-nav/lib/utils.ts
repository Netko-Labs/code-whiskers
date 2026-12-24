import type { TriageRecord } from '@/integrations/studio-api'
import {
  type CountSource,
  inBucket,
  isInOrganization,
  missingSentence,
  needsAttention,
  reasonOf,
  statusFor,
} from '../../shared/console-data'
import type { ConsoleItem, ConsoleNavItem, TriageStatus } from '../../shared/console-model'
import { itemRing } from '../../shared/ring-state'
import { countText } from './nav-counts'
import type { Bell, Note, NoteReader, NoteTarget } from './types'
import {
  MAX_NOTIFICATIONS,
  NOTIFICATION_WINDOW_MS,
  OWN_NOTIFICATIONS,
  QUIET_BELL,
  QUIET_BELL_CUT,
} from './values'

export function navKey(item: ConsoleNavItem): string {
  const params = item.params
  if (params && 'bucket' in params) return `bucket:${params.bucket}`
  if (params && 'section' in params) return `section:${params.section}`
  if (params && 'projectId' in params) return `project:${params.projectId}`
  return item.label
}

export function navPath(item: ConsoleNavItem): string {
  const params = item.params
  if (params && 'bucket' in params) return `/console/triage/${params.bucket}`
  if (params && 'section' in params) return `/console/${params.section}`
  if (params && 'projectId' in params) return `/console/projects/${params.projectId}`
  return item.to
}

export function isNavActive(item: ConsoleNavItem, pathname: string): boolean {
  const path = navPath(item)
  return pathname === path || (!item.isExact && pathname.startsWith(`${path}/`))
}

export function noteTarget(item: ConsoleItem): NoteTarget {
  if (item.issue) return { kind: 'issue', issueId: item.issue.id }
  if (item.alert) return { kind: 'rule', ruleId: item.alert.id }
  if (item.kind === 'review' && item.sourceId) return { kind: 'review', reviewId: item.sourceId }
  return { kind: 'bucket', bucket: needsAttention(item) ? 'inbox' : 'assigned', itemId: item.id }
}

function newsOf(item: ConsoleItem): string[] {
  if (item.issue) {
    const { badges, regressedAt } = item.issue
    return badges.map((badge) =>
      badge === 'regressed'
        ? `${item.id} ${badge} ${regressedAt?.getTime()}`
        : `${item.id} ${badge}`,
    )
  }
  if (item.alert) return [`${item.id} ${item.alert.lastFiredAt?.getTime()}`]
  return [item.kind === 'review' ? `${item.id} ${item.sourceId}` : item.id]
}

function toNote(item: ConsoleItem, status: TriageStatus, isAssigned: boolean): Note {
  const reason = `${reasonOf(item)} · ${item.scopeLabel}`
  return {
    id: item.id,
    news: isAssigned ? [...newsOf(item), `${item.id} assigned`] : newsOf(item),
    target: noteTarget(item),
    ring: itemRing(item, status),
    title: item.title,
    reason: isAssigned ? `Assigned to you · ${reason}` : reason,
    age: item.age,
  }
}

const timeOf = (item: ConsoleItem) => item.at?.getTime() ?? 0

/** What is yours first, then what the inbox gained in the last week, newest first. */
export function bellFrom(
  items: ConsoleItem[],
  records: Map<string, TriageRecord>,
  { viewerId, orgLogin }: NoteReader,
  now = new Date(),
): Bell {
  const entries = items
    .filter((item) => isInOrganization(item, orgLogin))
    .map((item) => ({ item, status: statusFor(item, records, now) }))
    .filter(({ status }) => !status.snoozedUntil)
    .sort((a, b) => timeOf(b.item) - timeOf(a.item))
  const mine = entries.filter(({ item, status }) => inBucket(item, status, 'assigned', viewerId))
  const inbox = entries.filter(({ item, status }) => inBucket(item, status, 'inbox', viewerId))
  const since = now.getTime() - NOTIFICATION_WINDOW_MS
  const news = inbox.filter((entry) => !mine.includes(entry) && timeOf(entry.item) >= since)

  const room = Math.max(OWN_NOTIFICATIONS, MAX_NOTIFICATIONS - news.length)
  const shown = [...mine.slice(0, room), ...news].slice(0, MAX_NOTIFICATIONS)
  const beyond = (bucket: typeof entries) => bucket.filter((entry) => !shown.includes(entry)).length
  return {
    notes: shown.map((entry) => toNote(entry.item, entry.status, mine.includes(entry))),
    moreInInbox: beyond(inbox),
    moreAssigned: beyond(mine),
  }
}

/** What the inbox holds beyond the bell; the least it can be while issues go on past those read. */
export function moreText({ notes, moreInInbox }: Bell, isCut: boolean): string {
  if (moreInInbox === 0) return 'Open the inbox'
  return `${countText(moreInInbox, isCut)} ${notes.length > 0 ? 'more' : 'older'} in the inbox`
}

export function quietText({ moreInInbox }: Bell, isCut: boolean): string {
  if (moreInInbox > 0) return 'Nothing new in the last week.'
  return isCut ? QUIET_BELL_CUT : QUIET_BELL
}

/** A list that failed may hold something, and without the decisions what was put away is back. */
export function gapText(missing: CountSource[]): string | null {
  const unread = missing.filter((name) => name !== 'decisions')
  if (unread.length > 0) return `${missingSentence(unread)}, so something may be missing here.`
  return missing.length > 0
    ? 'Decisions did not load, so done and snoozed items may be back here.'
    : null
}
