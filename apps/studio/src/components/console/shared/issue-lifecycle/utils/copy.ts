import type { WhiskersIssue } from '@/integrations/whiskers'
import { formatAge } from '@/shared/format-date'
import { DAY_MS, JUST_NOW_MS, SHA_LENGTH, SHORT_SHA_LENGTH, TOAST_TITLE_LENGTH } from '../constants'
import type { ArchiveChoice, LifecycleAction } from '../types'
import { SNOOZE_OPTIONS } from '../values'

export function plural(count: number, noun: string): string {
  return `${count.toLocaleString('en-US')} ${noun}${count === 1 ? '' : 's'}`
}

function failureMessage(verb: string, failed: number, asked: number): string {
  if (asked === 1) return `Could not ${verb} the issue — nothing changed`
  const count = failed === asked ? plural(asked, 'issue') : `${failed} of ${plural(asked, 'issue')}`
  return `Could not ${verb} ${count} — ${failed === 1 ? 'it is' : 'they are'} back as before`
}

export const lifecycleFailureMessage = (failed: number, asked: number): string =>
  failureMessage('save', failed, asked)

export const assignFailureMessage = (failed: number, asked: number): string =>
  failureMessage('assign', failed, asked)

/** Releases named by commit read like git does: seven characters. */
export function shortRelease(release: string): string {
  const isSha = release.length >= SHA_LENGTH && /^[0-9a-f]+$/i.test(release)
  return isSha ? release.slice(0, SHORT_SHA_LENGTH) : release
}

const CLOCK = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const WEEKDAY_CLOCK = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const CALENDAR_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** Today reads as a clock, this week as a weekday, anything later as a date. */
export function formatUntil(until: Date, now: Date): string {
  if (until.toDateString() === now.toDateString()) return CLOCK.format(until)
  if (until.getTime() - now.getTime() < 6 * DAY_MS) return WEEKDAY_CLOCK.format(until)
  return CALENDAR_DAY.format(until)
}

const agoText = (at: Date, now: Date) =>
  now.getTime() - at.getTime() < JUST_NOW_MS ? 'just now' : `${formatAge(at, now)} ago`

function archivedNote(issue: WhiskersIssue, now: Date): string {
  if (issue.archivedUntil) return `snoozed until ${formatUntil(issue.archivedUntil, now)}`
  if (issue.archiveUntilEvents !== null) {
    const left = Math.max(1, issue.archiveUntilEvents - issue.eventCount)
    return `archived until ${plural(left, 'more event')}`
  }
  if (issue.archiveUntilUsers !== null) {
    const left = Math.max(1, issue.archiveUntilUsers - issue.userCount)
    return `archived until ${plural(left, 'more user')}`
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
    return issue.resolvedAt ? `resolved ${agoText(issue.resolvedAt, now)}` : 'resolved'
  }
  if (issue.badges.includes('regressed')) {
    return issue.regressedAt ? `came back ${agoText(issue.regressedAt, now)}` : 'came back'
  }
  return issue.badges.includes('spiking') ? 'spiking' : null
}

function snoozeLabel(ms: number): string {
  const option = SNOOZE_OPTIONS.find(({ choice }) => choice.kind === 'for' && choice.ms === ms)
  return option?.label ?? 'a while'
}

function archivedMessage(choice: ArchiveChoice, what: string): string {
  if (choice.kind === 'for') return `Snoozed ${what} for ${snoozeLabel(choice.ms)}`
  if (choice.kind === 'forever') return `Archived ${what} forever`
  const more = choice.kind === 'events' ? 'more event' : 'more user'
  return `Archived ${what} until ${plural(choice.count, more)}`
}

function clip(title: string): string {
  return title.length > TOAST_TITLE_LENGTH ? `${title.slice(0, TOAST_TITLE_LENGTH - 1)}…` : title
}

/** The toast after a change: what happened, to what. */
export function lifecycleMessage(action: LifecycleAction, issues: WhiskersIssue[]): string {
  const [only] = issues
  const what = issues.length === 1 && only ? clip(only.title) : plural(issues.length, 'issue')
  if (action.kind === 'unresolve') return `Reopened ${what}`
  if (action.kind === 'resolve') {
    return action.mode === 'next_release'
      ? `Resolved ${what} in the next release`
      : `Resolved ${what}`
  }
  return archivedMessage(action.choice, what)
}
