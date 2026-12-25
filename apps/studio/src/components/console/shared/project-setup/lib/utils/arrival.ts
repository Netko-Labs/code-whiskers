import type { WhiskersIssue, WhiskersProject } from '@/integrations/whiskers'
import { formatAgo, formatMessageTime } from '@/shared/format-date'
import { isReceiving } from '../../../ring-state'
import { TEST_EVENT_TITLE } from '../constants'
import type { Arrival, ArrivalReading, ArrivalWords, Signal } from '../types'

export function eventSignalOf(
  issue: Pick<WhiskersIssue, 'id' | 'title' | 'lastSeen'> | null,
): Signal | null {
  return issue
    ? { kind: 'event', at: issue.lastSeen, issue: { id: issue.id, title: issue.title } }
    : null
}

/** The last error of the app itself, whatever became of its issue. */
export const appErrorOf = ({ lastEventAt }: Pick<WhiskersProject, 'lastEventAt'>): Signal | null =>
  lastEventAt ? { kind: 'event', at: lastEventAt } : null

/** The newer of the last log and the last span. */
export function telemetrySignalOf({
  lastLogAt,
  lastSpanAt,
}: Pick<WhiskersProject, 'lastLogAt' | 'lastSpanAt'>): Signal | null {
  if (lastSpanAt && (!lastLogAt || lastSpanAt > lastLogAt)) return { kind: 'trace', at: lastSpanAt }
  return lastLogAt ? { kind: 'log', at: lastLogAt } : null
}

/** A deleted issue uncovers an older one: that is not something landing. */
function isNewer(latest: Signal, first: Signal | null): boolean {
  if (!first) return true
  if (latest.issue?.id === first.issue?.id) return latest.at > first.at
  return latest.at >= first.at
}

/** Something that landed while the page was open stays landed, even if a later read fails. */
export function arrivalOf(
  { latest, first, heard, isFailing }: ArrivalReading,
  now = new Date(),
): Arrival {
  if (latest && first !== undefined && isNewer(latest, first)) {
    return { state: 'arrived', signal: latest }
  }
  if (isFailing) return { state: 'unreachable', signal: heard ?? null }
  if (heard === undefined) return { state: 'checking', signal: null }
  if (heard === null) return { state: 'waiting', signal: latest ?? null }
  return { state: isReceiving(heard.at, now) ? 'receiving' : 'quiet', signal: heard }
}

const TEST_LANDED: ArrivalWords = {
  title: 'The test event landed',
  note: 'It proves the way in, not the way out: it is tagged test, and a new project’s alert rule watches production.',
}

/** What the wait says. `arrived` names the thing itself: an error by its title. */
export function arrivalWords(
  { state, signal }: Arrival,
  isTelemetry: boolean,
  now = new Date(),
): ArrivalWords {
  const what = isTelemetry ? 'log or trace' : 'event'
  const ago = signal ? formatAgo(signal.at, now) : ''
  if (state === 'arrived' && signal) {
    if (signal.issue?.title === TEST_EVENT_TITLE) return TEST_LANDED
    const title = signal.issue?.title ?? `A ${signal.kind} landed`
    return { title, note: `Received at ${formatMessageTime(signal.at)}.` }
  }
  if (state === 'receiving' && signal) {
    return { title: 'Receiving', note: `The last ${signal.kind} came ${ago}.` }
  }
  if (state === 'quiet' && signal) {
    return { title: `Waiting for a new ${what}`, note: `The last one came ${ago}.` }
  }
  if (state === 'unreachable') {
    return { title: 'Whiskers is not answering', note: 'Still trying.' }
  }
  if (state === 'checking') return { title: 'Looking for events', note: '' }
  if (signal) {
    return {
      title: 'Waiting for the app',
      note: 'Only the test event has landed. Run the app to see its own.',
    }
  }
  return {
    title: `Waiting for the first ${what}`,
    note: isTelemetry
      ? 'It shows here the moment the exporter sends one.'
      : 'Run the app, or send a test event to see one land.',
  }
}
