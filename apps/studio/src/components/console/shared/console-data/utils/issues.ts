import type { TriageRecord } from '@/integrations/studio-api'
import type { IssueListParams, WhiskersIssue } from '@/integrations/whiskers'
import type { IssuePages } from '../types'

/** Every issue once, from the first page that has it: rows move between pages while they are read. */
export function issuesOf(...lists: (IssuePages | undefined)[]): WhiskersIssue[] {
  const byId = new Map<string, WhiskersIssue>()
  for (const { issues } of lists.flatMap((list) => list?.pages ?? []))
    for (const issue of issues) if (!byId.has(issue.id)) byId.set(issue.id, issue)
  return [...byId.values()]
}

/**
 * How many more wait than were read, `back` being those that came back. A worker from before it could
 * tell sends every open issue, and then nobody knows: null.
 */
export function waitingBeyond(list: IssuePages | undefined, back?: IssuePages): number | null {
  if (issuesOf(list).some(({ badges }) => badges.length === 0)) return null
  return Math.max(0, (list?.pages.at(-1)?.total ?? 0) - issuesOf(list, back).length)
}

/** In one order whatever the records are in: they name the read. */
export const issueIdsOf = (records: TriageRecord[]): string[] =>
  records
    .filter(({ itemKind }) => itemKind === 'issue')
    .map(({ itemRef }) => itemRef)
    .sort()

/** These issues, whatever state they are in and however long ago they were seen. */
export const issuesById = (ids: string[]): IssueListParams => ({
  status: 'all',
  sort: 'last_seen',
  ids,
  limit: ids.length,
})

const isClosed = ({ status }: TriageRecord) => status === 'resolved' || status === 'archived'

/**
 * Put away until a day that is still to come; the other archives have no day to come back on.
 * Decisions from before issues were archived until a day say `snoozed`.
 */
export function isAwayUntil(record: TriageRecord, now: Date): boolean {
  const { status, archiveMode, archiveValue, snoozedUntil } = record
  if (status === 'snoozed') return !!snoozedUntil && snoozedUntil > now
  if (status !== 'archived' || archiveMode !== 'until' || !archiveValue) return false
  return new Date(archiveValue) > now
}

/**
 * The issues that are the viewer's or snoozed, however long ago they were seen. By id, because both
 * are studio's to know and the worker can't filter by them.
 */
export function heldIssueIds(
  records: TriageRecord[],
  viewerId: string | undefined,
  now: Date,
): string[] {
  const isMine = ({ assigneeUserId }: TriageRecord) => !!viewerId && assigneeUserId === viewerId
  return issueIdsOf(
    records.filter((record) => (isMine(record) && !isClosed(record)) || isAwayUntil(record, now)),
  )
}
