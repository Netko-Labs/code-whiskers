import type { TriageRecord } from '@/integrations/studio-api'
import type { IssueBadge } from '@/integrations/whiskers'
import {
  type CountSource,
  inBucket,
  missingSentence,
  reasonAndPlace,
  statusFor,
} from '../../shared/console-data'
import type {
  ConsoleItem,
  ConsoleNavItem,
  ConsoleOrg,
  TriageStatus,
} from '../../shared/console-model'
import { isInScope } from '../../shared/console-scope'
import { itemRing } from '../../shared/ring-state'
import { countText } from './nav-counts'
import type { Bell, Note, NoteReader, NoteTarget } from './types'
import {
  ALL_ORGANIZATIONS,
  MAX_NOTIFICATIONS,
  NOTIFICATION_WINDOW_MS,
  OWN_NOTIFICATIONS,
  QUIET_BELL,
} from './values'

export function navPath(item: ConsoleNavItem): string {
  const params = item.params
  if (params && 'bucket' in params) return `/console/triage/${params.bucket}`
  if (params && 'projectId' in params) return `/console/projects/${params.projectId}`
  return item.to
}

export function isNavActive(item: ConsoleNavItem, pathname: string): boolean {
  const path = navPath(item)
  if (item.isExact) return pathname === path
  return [path, ...(item.covers ?? [])].some(
    (own) => pathname === own || pathname.startsWith(`${own}/`),
  )
}

/** "All" only earns a row when there is more than one installation to choose between. */
export function orgChoicesOf(orgs: ConsoleOrg[]): ConsoleOrg[] {
  return orgs.length > 1 ? [ALL_ORGANIZATIONS, ...orgs] : orgs
}

/** An address can name one the viewer has no installation of; it narrows the lists all the same. */
export function currentOrg(orgs: ConsoleOrg[], picked: string | null): ConsoleOrg {
  if (!picked) return (orgs.length === 1 && orgs[0]) || ALL_ORGANIZATIONS
  const login = picked.toLowerCase()
  return (
    orgs.find((org) => org.login.toLowerCase() === login) ?? {
      ...ALL_ORGANIZATIONS,
      login: picked,
      name: picked,
      mono: picked.slice(0, 2).toUpperCase(),
    }
  )
}

/** GitHub's page of the installation shown; all of them together, or none of ours, have no page. */
export function installationSettingsUrl(orgs: ConsoleOrg[], current: ConsoleOrg): string | null {
  if (!current.login || !orgs.includes(current)) return null
  return current.isOrganization
    ? `https://github.com/organizations/${current.login}/settings/installations`
    : 'https://github.com/settings/installations'
}

export function noteTarget(item: ConsoleItem): NoteTarget {
  if (item.issue) return { kind: 'issue', issueId: item.issue.id }
  if (item.alert) return { kind: 'rule', ruleId: item.alert.id }
  if (item.kind === 'review' && item.sourceId) return { kind: 'review', reviewId: item.sourceId }
  return { kind: 'bucket', bucket: item.isWaiting ? 'inbox' : 'assigned', itemId: item.id }
}

function newsOf(item: ConsoleItem): string[] {
  if (item.issue) {
    const { badges, regressedAt, unarchivedAt } = item.issue
    const times: Partial<Record<IssueBadge, Date | null>> = {
      regressed: regressedAt,
      returned: unarchivedAt,
    }
    return badges.map((badge) =>
      badge in times ? `${item.id} ${badge} ${times[badge]?.getTime()}` : `${item.id} ${badge}`,
    )
  }
  if (item.alert) return [`${item.id} ${item.alert.lastFiredAt?.getTime()}`]
  return [item.kind === 'review' ? `${item.id} ${item.sourceId}` : item.id]
}

function toNote(item: ConsoleItem, status: TriageStatus, isAssigned: boolean): Note {
  const reason = reasonAndPlace(item)
  return {
    id: item.id,
    news: isAssigned ? [...newsOf(item), `${item.id} assigned`] : newsOf(item),
    target: noteTarget(item),
    ring: itemRing(item, status),
    title: item.title,
    reason: isAssigned ? `Assigned to you · ${reason}` : reason,
    at: item.at,
  }
}

/** What is yours first, then what the inbox gained in the last week, newest first. */
export function bellFrom(
  items: ConsoleItem[],
  records: Map<string, TriageRecord>,
  { viewerId, scope, unread }: NoteReader,
  now: Date,
): Bell {
  const entries = items
    .filter((item) => isInScope(scope, item))
    .map((item) => ({ item, status: statusFor(item, records, now) }))
    .filter(({ status }) => !status.snoozedUntil)
    .sort((a, b) => b.item.at.getTime() - a.item.at.getTime())
  const mine = entries.filter(({ item, status }) => inBucket(item, status, 'assigned', viewerId))
  const inbox = entries.filter(({ item, status }) => inBucket(item, status, 'inbox', viewerId))
  const since = now.getTime() - NOTIFICATION_WINDOW_MS
  const news = inbox.filter((entry) => !mine.includes(entry) && entry.item.at.getTime() >= since)

  const room = Math.max(OWN_NOTIFICATIONS, MAX_NOTIFICATIONS - news.length)
  const shown = [...mine.slice(0, room), ...news].slice(0, MAX_NOTIFICATIONS)
  const beyond = (bucket: typeof entries) => bucket.filter((entry) => !shown.includes(entry)).length
  return {
    notes: shown.map((entry) => toNote(entry.item, entry.status, mine.includes(entry))),
    moreInInbox: beyond(inbox) + unread,
    moreAssigned: beyond(mine),
  }
}

/** What the inbox holds beyond the bell; the least it can be while a list goes on past what was read. */
export function moreText({ notes, moreInInbox }: Bell, isCut: boolean): string {
  if (moreInInbox === 0) return 'Open the inbox'
  return `${countText(moreInInbox, isCut)} ${notes.length > 0 ? 'more' : 'older'} in the inbox`
}

export function quietText({ moreInInbox }: Bell, cut: string | null): string {
  if (moreInInbox > 0) return 'Nothing new in the last week.'
  return cut ? `Nothing recent needs you. ${cut}` : QUIET_BELL
}

/** A list that failed may hold something, and without the decisions what was put away is back. */
export function gapText(missing: CountSource[]): string | null {
  const unread = missing.filter((name) => name !== 'decisions')
  if (unread.length > 0) return `${missingSentence(unread)}, so something may be missing here.`
  return missing.length > 0
    ? 'Decisions did not load, so done and snoozed items may be back here.'
    : null
}
