import { countOf, formatInteger } from '@/components/shared/stats'
import type { WhiskersLogPattern, WhiskersOverview } from '@/integrations/whiskers'
import { formatAgo } from '@/shared/format-date'
import { formatList } from '@/shared/format-names'
import { upperFirst } from '@/shared/letter-case'
import { loggedThisHour, placeOf, reasonAndPlace } from '../../../shared/console-data'
import type { ConsoleItem } from '../../../shared/console-model'
import { formatUntil } from '../../../shared/issue-lifecycle'
import { DONE_DAYS } from '../constants'
import type { HourColumn, TriageEntry, TriageModel } from '../types'
import { RETURNS_WHEN } from '../values'

const verbOf = ({ issue }: ConsoleItem): string => {
  if (!issue) return 'Done'
  return issue.status === 'archived' ? 'Archived' : 'Resolved'
}

/** "by Mina", "by you"; nothing when it was Whiskers, or somebody who left. */
function byWhom({ status: { decidedBy } }: TriageEntry, viewerId: string | undefined): string {
  if (!decidedBy) return ''
  if (viewerId && decidedBy.userId === viewerId) return ' by you'
  return decidedBy.name ? ` by ${decidedBy.name}` : ''
}

/** Merged or closed while it was away: there is nothing left to decide about it here. */
export const isClosedSince = ({ pull }: ConsoleItem): boolean => !!pull && pull.state !== 'open'

/** The second line of a row: why it is here, until when it is away, or who is through with it. */
export function rowLine(entry: TriageEntry, viewerId: string | undefined, now = new Date()) {
  const { item, status } = entry
  if (status.snoozedUntil) {
    return `Snoozed until ${formatUntil(status.snoozedUntil, now)} · ${placeOf(item)}`
  }
  if (status.done) {
    const since = isClosedSince(item) && `${item.pull?.state} since`
    return [`${verbOf(item)}${byWhom(entry, viewerId)}`, placeOf(item), since]
      .filter(Boolean)
      .join(' · ')
  }
  return reasonAndPlace(item)
}

/** What was decided, as the first thing the pane says; null while nothing is. */
export function standingOf(
  entry: TriageEntry,
  viewerId: string | undefined,
  now = new Date(),
): string | null {
  const { item, status } = entry
  const by = byWhom(entry, viewerId)
  if (status.snoozedUntil) return `Snoozed until ${formatUntil(status.snoozedUntil, now)}${by}.`
  if (!status.done) return null
  const when = status.decidedAt ? `, ${formatAgo(status.decidedAt, now)}` : ''
  const next = isClosedSince(item) ? `It was ${item.pull?.state} since.` : returnsWhen(item)
  return `Done${by}${when}. ${next}`
}

/** What was done with it last, as in "it was moved back". */
export function lastChangeOf({ done, snoozedUntil }: TriageEntry['status']): string {
  if (snoozedUntil) return 'snoozed'
  return done ? 'marked done' : 'moved back'
}

export const returnsWhen = ({ kind }: ConsoleItem): string =>
  kind === 'review' ? RETURNS_WHEN.review : RETURNS_WHEN.log

/** A message says of what, because the pane is on the next item by then. */
export const doneMessage = (item: ConsoleItem): string =>
  `${upperFirst(item.handle)} is done. ${returnsWhen(item)}`

/** Moving it back only shows it again when there is something left to do about it. */
export const backMessage = ({ handle, isWaiting }: ConsoleItem): string =>
  isWaiting
    ? `${upperFirst(handle)} is back in the inbox`
    : `${upperFirst(handle)} is no longer put away. It shows in the inbox once it needs someone`

/** How many there are, for the top bar; null for none, which the page says, and while nobody knows. */
export function countText({
  counts: { total, isFloor },
  isDone,
}: Pick<TriageModel, 'counts' | 'isDone'>): string | null {
  if (!total) return null
  const count = `${formatInteger(total)}${isFloor ? '+' : ''}`
  return isDone ? `${count} done in the last ${countOf(DONE_DAYS, 'day')}` : count
}

export function goneNote(count: number): string | null {
  if (count === 0) return null
  const what = count === 1 ? 'One more decision was' : `${formatInteger(count)} more decisions were`
  return `${what} about something closed, deleted or no longer logged.`
}

/** Another item opens in its place, and nobody should take that one for the one they were sent. */
export function notHereNote({ counts, beyond }: Pick<TriageModel, 'counts' | 'beyond'>): string {
  const isWhole = counts.total !== null && !counts.isFloor && beyond.count === 0
  return isWhole
    ? 'Not opened: that item is not in this list. Somebody may have dealt with it.'
    : 'Not opened: that item is not among what is loaded here.'
}

/** What went on in the last day while nothing needed anyone; null until the worker has said it. */
export function dayNote(totals: WhiskersOverview['totals'] | undefined): string | null {
  if (!totals) return null
  const parts = [
    totals.events > 0 && countOf(totals.events, 'error'),
    totals.reviews > 0 && countOf(totals.reviews, 'review'),
    !!totals.deployCount && countOf(totals.deployCount, 'deploy'),
  ].filter((part) => part !== false)
  if (parts.length === 0) return 'Nothing came in since yesterday.'
  return `Since yesterday: ${formatList(parts)}.`
}

/** How often a log pattern repeats, as the first thing its pane says. */
export function logLines(log: WhiskersLogPattern): string {
  const recent = loggedThisHour(log)
  const lately =
    recent > 0 ? `${countOf(recent, 'line')} in the last hour` : 'None in the last hour'
  return `${lately}, ${formatInteger(log.count)} in the last 24.`
}

/** The hours of a log pattern, the running one last. */
export function hourColumns(hourly: number[]): HourColumn[] {
  return hourly.map((count, index) => {
    const ago = hourly.length - 1 - index
    const when = ago === 0 ? 'Last hour' : `${ago} to ${countOf(ago + 1, 'hour')} ago`
    return { count, label: `${when}: ${countOf(count, 'line')}` }
  })
}
