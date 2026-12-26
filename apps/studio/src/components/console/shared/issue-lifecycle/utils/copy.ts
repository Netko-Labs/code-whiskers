import { countOf } from '@/components/shared/stats'
import type { Member } from '@/integrations/studio-api'
import { loudestBadge, type WhiskersIssue } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { DAY_MS, formatAgo, formatDay, formatMessageTime } from '@/shared/format-date'
import { SHA_LENGTH, SHORT_SHA_LENGTH, TOAST_TITLE_LENGTH } from '../constants'
import type { ArchiveChoice, ChangeFailure, LifecycleAction } from '../types'
import { SNOOZE_OPTIONS } from '../values'

/** Enough of a title to know which issue is meant; an error can be pages long. */
export function clip(title: string): string {
  return title.length > TOAST_TITLE_LENGTH ? `${title.slice(0, TOAST_TITLE_LENGTH - 1)}…` : title
}

function nameOf(issues: Pick<WhiskersIssue, 'title'>[]): string {
  const [only] = issues
  return issues.length === 1 && only ? clip(only.title) : countOf(issues.length, 'issue')
}

export function assignedMessage(
  issues: Pick<WhiskersIssue, 'title'>[],
  member: Pick<Member, 'name'> | null,
): string {
  const what = nameOf(issues)
  return member ? `Assigned ${what} to ${member.name}` : `Unassigned ${what}`
}

/** What was not done, to which or to how many, and why: by now the page may be on another one. */
export function failureMessage(change: string, { issues, failed, error }: ChangeFailure): string {
  const what = `${failed === issues.length ? '' : `${failed} of `}${nameOf(issues)}`
  return `${what} ${failed === 1 ? 'was' : 'were'} not ${change}: ${failureReason(error)}`
}

export function changeOf(action: LifecycleAction): string {
  if (action.kind === 'unresolve') return 'reopened'
  if (action.kind === 'resolve') return 'resolved'
  return action.choice.kind === 'for' ? 'snoozed' : 'archived'
}

/** Releases named by commit read like git does: seven characters. */
export function shortRelease(release: string): string {
  const isSha = release.length >= SHA_LENGTH && /^[0-9a-f]+$/i.test(release)
  return isSha ? release.slice(0, SHORT_SHA_LENGTH) : release
}

const WEEKDAY_CLOCK = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Today reads as a clock, this week as a weekday, anything later as a date. */
export function formatUntil(until: Date, now = new Date()): string {
  if (until.toDateString() === now.toDateString()) return formatMessageTime(until)
  if (until.getTime() - now.getTime() < 6 * DAY_MS) return WEEKDAY_CLOCK.format(until)
  return formatDay(until)
}

function archivedNote(issue: WhiskersIssue, now: Date): string {
  if (issue.archivedUntil) return `snoozed until ${formatUntil(issue.archivedUntil, now)}`
  if (issue.archiveUntilEvents !== null) {
    const left = Math.max(1, issue.archiveUntilEvents - issue.eventCount)
    return `archived until ${countOf(left, 'more event')}`
  }
  if (issue.archiveUntilUsers !== null) {
    const left = Math.max(1, issue.archiveUntilUsers - issue.userCount)
    return `archived until ${countOf(left, 'more user')}`
  }
  return 'archived forever'
}

/**
 * What the ring alone cannot say: when it came back, what an archived issue waits for. Null for an
 * open issue, new or not, because how old it is already stands beside it.
 */
export function stateNote(issue: WhiskersIssue, now: Date): string | null {
  if (issue.status === 'archived') return archivedNote(issue, now)
  if (issue.status === 'resolved') {
    if (issue.resolvedInRelease) {
      return `resolved in the release after ${shortRelease(issue.resolvedInRelease)}`
    }
    return issue.resolvedAt ? `resolved ${formatAgo(issue.resolvedAt, now)}` : 'resolved'
  }
  const since = (words: string, at: Date | null) => (at ? `${words} ${formatAgo(at, now)}` : words)
  const badge = loudestBadge(issue)
  if (badge === 'regressed') return since('came back', issue.regressedAt)
  if (badge === 'returned') return since('back from the archive', issue.unarchivedAt)
  return badge === 'spiking' ? 'spiking' : null
}

function snoozeLabel(ms: number): string {
  const option = SNOOZE_OPTIONS.find(({ choice }) => choice.kind === 'for' && choice.ms === ms)
  return option?.label ?? 'a while'
}

function archivedMessage(choice: ArchiveChoice, what: string): string {
  if (choice.kind === 'for') return `Snoozed ${what} for ${snoozeLabel(choice.ms)}`
  if (choice.kind === 'forever') return `Archived ${what} forever`
  const more = choice.kind === 'events' ? 'more event' : 'more user'
  return `Archived ${what} until ${countOf(choice.count, more)}`
}

/** Whiskers resolves an issue without a release at once: there is no next one to wait for. */
function nextReleaseMessage(issues: WhiskersIssue[], what: string): string {
  const later = `Resolved ${what} in the next release`
  const unnamed = issues.filter(({ lastRelease }) => !lastRelease).length
  if (unnamed === 0) return later
  const done = unnamed === issues.length ? `Resolved ${what}` : `${later}, ${unnamed} of them now`
  return `${done} — ${unnamed === 1 ? 'its' : 'their'} events carry no release to wait for`
}

/** The toast after a change: what happened, to what. */
export function lifecycleMessage(action: LifecycleAction, issues: WhiskersIssue[]): string {
  const what = nameOf(issues)
  if (action.kind === 'unresolve') return `Reopened ${what}`
  if (action.kind === 'resolve') {
    return action.mode === 'next_release' ? nextReleaseMessage(issues, what) : `Resolved ${what}`
  }
  return archivedMessage(action.choice, what)
}
