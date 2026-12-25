import type { TriageItemKind, TriageRecord } from '@/integrations/studio-api'
import type { WhiskersPullRequest } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import type { ConsoleItem } from '../../console-model'
import { type ConsoleScope, isInScope, PROJECT_SCOPE_PREFIX } from '../../console-scope'
import type { DoneItemsResult } from '../types'
import { DONE_READ, DONE_SOURCE, DONE_WINDOW_MS } from '../values'
import { isAwayUntil } from './issues'
import { DONE_STATUSES, triageKey } from './triage'

/** What people put away lately, the newest first; a snooze ends by itself and is no such thing. */
export function doneRecords(records: TriageRecord[], now: Date): TriageRecord[] {
  const since = now.getTime() - DONE_WINDOW_MS
  return records
    .filter(({ itemKind, status }) => itemKind !== 'finding' && DONE_STATUSES.has(status))
    .filter((record) => record.updatedAt.getTime() >= since && !isAwayUntil(record, now))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, DONE_READ)
}

/** One row per pull request; the read that says it is still open goes first. */
export function mergePulls(...lists: WhiskersPullRequest[][]): WhiskersPullRequest[] {
  const byRef = new Map<string, WhiskersPullRequest>()
  for (const pull of lists.flat()) {
    const ref = `${slugOf(pull)}#${pull.number}`.toLowerCase()
    if (!byRef.has(ref)) byRef.set(ref, pull)
  }
  return [...byRef.values()]
}

/** A decision is kept under the project or the repository of its item. */
function placeOfRecord({ scope }: TriageRecord) {
  return scope.startsWith(PROJECT_SCOPE_PREFIX)
    ? { projectId: scope.slice(PROJECT_SCOPE_PREFIX.length) }
    : { repository: scope }
}

/** Not listed is only gone once the list that would have it was read to its end. */
function isReadWhole(sources: DoneItemsResult['sources'], kind: TriageItemKind): boolean {
  const source = sources[DONE_SOURCE[kind]]
  return source?.status === 'ready' && !source.isCut
}

/** The items these decisions are about, and how many are about something that is gone by now. */
export function matchRecords(
  items: ConsoleItem[],
  records: TriageRecord[],
  scope: ConsoleScope,
  sources: DoneItemsResult['sources'],
): Pick<DoneItemsResult, 'items' | 'goneCount'> {
  const wanted = records.filter((record) => isInScope(scope, placeOfRecord(record)))
  const missing = new Set(wanted.map(triageKey))
  const found = items.filter(({ triage }) => triage && missing.has(triageKey(triage)))
  for (const { triage } of found) if (triage) missing.delete(triageKey(triage))
  const gone = wanted.filter(
    (record) => missing.has(triageKey(record)) && isReadWhole(sources, record.itemKind),
  )
  return { items: found, goneCount: gone.length }
}
