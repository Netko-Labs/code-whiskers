import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import type { BusyIssueLists, IssuePages, SourceQuery } from '../types'
import { ISSUE_BADGE_MS, ISSUE_SPIKE_MS, OWNED_ISSUES_READ } from '../values'

/** Every issue once, from the first list that has it. */
export function issuesOf(...lists: (IssuePages | undefined)[]): WhiskersIssue[] {
  const byId = new Map<string, WhiskersIssue>()
  for (const { issues } of lists.flatMap((list) => list?.pages ?? []))
    for (const issue of issues) if (!byId.has(issue.id)) byId.set(issue.id, issue)
  return [...byId.values()]
}

/** A list runs from the newest by one date: past a last row older than the window, none is in it. */
export function goesOnWithin(
  list: IssuePages | undefined,
  date: 'firstSeen' | 'lastSeen',
  windowMs: number,
  now = new Date(),
): boolean {
  const end = list?.pages.at(-1)
  const last = end?.issues.at(-1)
  return !!end?.nextCursor && !!last && now.getTime() - last[date].getTime() < windowMs
}

/** Even asked for by themselves, what came back, is new or spikes may not fit one page each. */
export function isFlooded(lists: BusyIssueLists, now = new Date()): boolean {
  const { page, regressed, returned, newest } = lists
  return (
    goesOnWithin(regressed, 'lastSeen', ISSUE_BADGE_MS, now) ||
    goesOnWithin(returned, 'lastSeen', ISSUE_BADGE_MS, now) ||
    goesOnWithin(newest, 'firstSeen', ISSUE_BADGE_MS, now) ||
    goesOnWithin(page, 'lastSeen', ISSUE_SPIKE_MS, now)
  )
}

const isClosed = ({ status }: TriageRecord) => status === 'resolved' || status === 'archived'

/** By id, because who owns an issue is studio's to know and the worker can't filter by it. */
export function ownedIssueIds(records: TriageRecord[], viewerId: string | undefined): string[] {
  if (!viewerId) return []
  return records
    .filter((record) => record.itemKind === 'issue' && record.assigneeUserId === viewerId)
    .sort(
      (a, b) =>
        Number(isClosed(a)) - Number(isClosed(b)) || b.updatedAt.getTime() - a.updatedAt.getTime(),
    )
    .slice(0, OWNED_ISSUES_READ)
    .map((record) => record.itemRef)
    .sort()
}

/** Reads that only say something together: as good as the worst of them, as old as the oldest. */
export function joinedSource(queries: SourceQuery[]): SourceQuery {
  return {
    data: queries.some(({ data }) => data === undefined) ? undefined : true,
    error: queries.find(({ error }) => error)?.error ?? null,
    dataUpdatedAt: Math.min(...queries.map(({ dataUpdatedAt }) => dataUpdatedAt)),
  }
}
