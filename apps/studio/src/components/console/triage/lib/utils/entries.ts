import { type TriageRecord, triageKey } from '@/integrations/studio-api'
import type { WhiskersPull } from '@/integrations/whiskers'
import { inBucket, statusFor } from '../../../shared/console-data'
import type { ConsoleItem, TriageBucket, TriageFilter } from '../../../shared/console-model'
import { type ConsoleScope, isInScope } from '../../../shared/console-scope'
import type { EntryRequest, FollowedEntry, FollowRequest, TriageEntry } from '../types'
import { FILTER_KIND, KIND_TABS } from '../values'

/** Every item of the scope with what was decided about it, whichever list it belongs in. */
export const entriesOf = (
  items: ConsoleItem[],
  records: Map<string, TriageRecord>,
  scope: ConsoleScope,
  now: Date,
): TriageEntry[] =>
  items
    .filter((item) => isInScope(scope, item))
    .map((item) => ({ item, status: statusFor(item, records, now) }))

/** What a bucket holds, the one that moved last first. */
export const bucketEntries = (
  all: TriageEntry[],
  { bucket, viewerId }: EntryRequest,
): TriageEntry[] => all.filter(({ item, status }) => inBucket(item, status, bucket, viewerId))

const decidedTime = ({ status }: TriageEntry) => status.decidedAt?.getTime() ?? 0

/** What was decided about them and still holds, the last decision first. */
export function doneEntries(all: TriageEntry[], { bucket, viewerId }: EntryRequest): TriageEntry[] {
  return all
    .filter(({ status }) => status.done)
    .filter(({ status }) => bucket !== 'assigned' || status.assigneeUserId === viewerId)
    .sort((a, b) => decidedTime(b) - decidedTime(a))
}

/** What this tab names when it writes about it: the thing itself, or what studio keeps of it. */
export const writtenAs = ({ triage, issue, alert }: ConsoleItem): string[] =>
  [triage ? triageKey(triage) : undefined, issue?.id, alert?.id].filter(
    (thing) => thing !== undefined,
  )

/** What people made of an issue or a rule, as the lists have it. */
const listedAs = ({ issue, alert }: ConsoleItem): string =>
  [issue?.status, alert?.state === 'muted'].join('|')

/**
 * One whose row is gone, as it is now. It is dealt with once its reader decided, or handed it over in
 * the list of what is mine. One that calmed down, was merged or was moved by a teammate is not:
 * whoever reads it can go on. A list shows a decision a moment before studio names who made it, and
 * nobody is named for the rest: it was the reader if this tab is writing it, or comes back from the
 * item's own page.
 */
export function followEntry(
  before: TriageEntry,
  latest: TriageEntry,
  { bucket, viewerId, isBack, isBeingWritten }: FollowRequest,
): FollowedEntry {
  const { item, status } = latest
  const isWriting = (thing: string | undefined) => thing !== undefined && isBeingWritten(thing)
  const isMoved = listedAs(item) !== listedAs(before.item)
  const isRecorded = status.decidedAt?.getTime() !== before.status.decidedAt?.getTime()
  const isHandedOver =
    bucket === 'assigned' && status.assigneeUserId !== before.status.assigneeUserId
  const named = isRecorded && status.decidedBy?.userId
  const isHere = isBack || isWriting(item.triage ? triageKey(item.triage) : undefined)
  const isOwn = named ? named === viewerId : isHere
  return {
    entry: latest,
    isDealtWith:
      (isMoved && isWriting(item.issue?.id ?? item.alert?.id)) ||
      (isOwn && (isMoved || isRecorded || isHandedOver)),
  }
}

/** The item of a list that has not heard yet, or never will, that the pull request is closed. */
export function itemNow(item: ConsoleItem, state: WhiskersPull['state'] | undefined): ConsoleItem {
  const { pull, loop } = item
  if (!pull || !loop || !state || state === 'open') return item
  return { ...item, pull: { ...pull, state }, loop: { ...loop, standing: state } }
}

export const matchesFilter = ({ item }: TriageEntry, filter: TriageFilter | undefined): boolean =>
  !filter || item.kind === FILTER_KIND[filter]

/** Every word of it, in any order, as people type "stripe checkout". */
export function matchesWords({ item }: TriageEntry, words: string): boolean {
  const { handle, title, repository, scopeLabel, log } = item
  const text = [handle, title, repository, scopeLabel, log?.service].join(' ').toLowerCase()
  return words
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

/** Nobody owns or snoozes an alert, and one that stopped was not decided: only the inbox has them. */
export const tabsOf = (bucket: TriageBucket, isDone: boolean) =>
  bucket === 'inbox' && !isDone ? KIND_TABS : KIND_TABS.filter(({ filter }) => filter !== 'alerts')
