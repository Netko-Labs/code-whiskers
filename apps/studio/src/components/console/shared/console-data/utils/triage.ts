import type { QueryClient } from '@tanstack/react-query'
import { isBeingWritten } from '@/integrations/own-writes'
import {
  type TriageItemRef,
  type TriageRecord,
  triageKey,
  triageQuery,
  viewerQuery,
} from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import type { ConsoleItem, TriageBucket, TriageStatus } from '../../console-model'
import { type ConsoleScope, isInScope } from '../../console-scope'

const UNDECIDED: TriageStatus = {
  done: false,
  snoozedUntil: null,
  assigneeUserId: null,
  decidedAt: null,
  decidedBy: null,
}

/** Whoever decided one of these is through with it, until it moves again. */
export const DONE_STATUSES: ReadonlySet<TriageRecord['status']> = new Set(['resolved', 'archived'])

/** The dismissal key the reviewer matches on: file and title survive a re-review, ids do not. */
export function findingRef(scope: string, finding: { file: string; title: string }): TriageItemRef {
  return { scope, itemKind: 'finding', itemRef: `${finding.file}:${finding.title}` }
}

/** An issue is triaged under its project. */
export function issueTriageRef(issue: Pick<WhiskersIssue, 'id' | 'projectId'>): TriageItemRef {
  return { scope: `project:${issue.projectId}`, itemKind: 'issue', itemRef: issue.id }
}

/**
 * An issue is snoozed by archiving it until a time, and Whiskers brings it back within a minute of
 * that: until then it is under Snoozed, not nowhere. Every other snooze ends by the clock.
 */
function snoozeEnd(
  { issue }: ConsoleItem,
  record: TriageRecord | undefined,
  now: Date,
): Date | null {
  if (issue) return issue.status === 'archived' ? issue.archivedUntil : null
  const end = record?.status === 'snoozed' ? record.snoozedUntil : null
  return end && end > now ? end : null
}

/** A decision on a review or a log pattern is older news once the item moved again after it. */
function isPutAway({ issue, at }: ConsoleItem, record: TriageRecord | undefined): boolean {
  if (issue) return issue.status !== 'unresolved'
  return !!record && DONE_STATUSES.has(record.status) && record.updatedAt >= at
}

/** Whether an issue is open is the worker's to say; who has it, and who decided, is studio's. */
export function statusFor(
  item: ConsoleItem,
  records: Map<string, TriageRecord>,
  now: Date,
): TriageStatus {
  const record = item.triage ? records.get(triageKey(item.triage)) : undefined
  const snoozedUntil = snoozeEnd(item, record, now)
  const status = { ...UNDECIDED, done: !snoozedUntil && isPutAway(item, record), snoozedUntil }
  if (!record) return status
  const isDecided = record.status !== 'open'
  return {
    ...status,
    assigneeUserId: record.assigneeUserId,
    decidedAt: isDecided ? record.updatedAt : null,
    decidedBy: isDecided
      ? { userId: record.decidedByUserId ?? null, name: record.decidedByName ?? null }
      : null,
  }
}

/** Done items leave every bucket; the inbox also drops running snoozes and what waits for no one. */
export function inBucket(
  item: ConsoleItem,
  status: TriageStatus,
  bucket: TriageBucket,
  viewerId: string | undefined,
): boolean {
  if (status.done) return false
  if (bucket === 'assigned') return !!viewerId && status.assigneeUserId === viewerId
  if (bucket === 'snoozed') return status.snoozedUntil !== null
  return item.isWaiting && status.snoozedUntil === null
}

/** What needs someone in this scope: the headline, the inbox and the scope picker agree. */
export function inboxItems(
  items: ConsoleItem[],
  records: Map<string, TriageRecord>,
  scope: ConsoleScope,
  now: Date,
): ConsoleItem[] {
  return items.filter(
    (item) =>
      isInScope(scope, item) && inBucket(item, statusFor(item, records, now), 'inbox', undefined),
  )
}

export function readTriage(queryClient: QueryClient, ref: TriageItemRef): TriageRecord | undefined {
  const key = triageKey(ref)
  return queryClient.getQueryData(triageQuery().queryKey)?.find((r) => triageKey(r) === key)
}

/** Whoever decides here is who studio will name, so the row can say so before studio answers. */
function decidedHere(queryClient: QueryClient) {
  const viewer = queryClient.getQueryData(viewerQuery().queryKey)
  return {
    updatedAt: new Date(),
    ...(viewer && { decidedByUserId: viewer.id, decidedByName: viewer.name }),
  }
}

/**
 * Optimistic write into the cached decisions; returns what was there so a failure can undo it. Only
 * a decision is dated, as studio does: handing an item over must not make an old one count again.
 */
export function patchTriageCache(
  queryClient: QueryClient,
  ref: TriageItemRef,
  patch: Partial<Omit<TriageRecord, keyof TriageItemRef | 'updatedAt'>>,
): TriageRecord | undefined {
  const key = triageKey(ref)
  const previous = readTriage(queryClient, ref)
  const base: TriageRecord = previous ?? {
    ...ref,
    status: 'open',
    assigneeUserId: null,
    snoozedUntil: null,
    note: null,
    updatedAt: new Date(),
  }
  const next: TriageRecord = { ...base, ...patch, ...(patch.status && decidedHere(queryClient)) }
  queryClient.setQueryData(triageQuery().queryKey, (records = []) => [
    ...records.filter((r) => triageKey(r) !== key),
    next,
  ])
  return previous
}

/** Puts a decision that was refused back as it was, unless somebody decided again meanwhile. */
export function restoreTriageCache(
  queryClient: QueryClient,
  ref: TriageItemRef,
  previous: TriageRecord | undefined,
): void {
  const key = triageKey(ref)
  if (isBeingWritten(key)) return
  queryClient.setQueryData(triageQuery().queryKey, (records = []) => [
    ...records.filter((r) => triageKey(r) !== key),
    ...(previous ? [previous] : []),
  ])
}
