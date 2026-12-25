import type { TriageRecord } from '@/integrations/studio-api'
import {
  type OpenPullRequests,
  pullRequestRef,
  type WhiskersPullRequest,
} from '@/integrations/whiskers'
import { DONE_PULLS_HELD, PULL_REQUEST_REF } from '../values'
import { isAwayUntil } from './issues'
import { DONE_STATUSES } from './triage'

/** One row per pull request; the read that says it is still open goes first. */
export function mergePulls(...lists: WhiskersPullRequest[][]): WhiskersPullRequest[] {
  const byRef = new Map<string, WhiskersPullRequest>()
  for (const pull of lists.flat()) {
    const ref = pullRequestRef(pull)
    if (!byRef.has(ref)) byRef.set(ref, pull)
  }
  return [...byRef.values()]
}

/**
 * The pull requests that are the viewer's or snoozed, in one order whatever the records are in. One the
 * viewer was done with is theirs again once it moves, so the last of those are among them.
 */
export function heldPullRefs(
  records: TriageRecord[],
  viewerId: string | undefined,
  now: Date,
): string[] {
  const reviews = records.filter(({ itemKind }) => itemKind === 'review')
  const mine = reviews.filter(({ assigneeUserId }) => !!viewerId && assigneeUserId === viewerId)
  const done = mine
    .filter(({ status }) => DONE_STATUSES.has(status))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
  const held = [
    ...mine.filter(({ status }) => !DONE_STATUSES.has(status)),
    ...reviews.filter((record) => isAwayUntil(record, now)),
    ...done.slice(0, DONE_PULLS_HELD),
  ].map(({ scope, itemRef }) => `${scope}${itemRef}`.toLowerCase())
  return [...new Set(held)].filter((ref) => PULL_REQUEST_REF.test(ref)).sort()
}

/** Of these, the ones a list that was cut does not have. One that was not has every open one. */
export function refsBeyond(open: OpenPullRequests | undefined, refs: string[]): string[] {
  if (!open?.isCut) return []
  const listed = new Set(open.pulls.map(pullRequestRef))
  return refs.filter((ref) => !listed.has(ref))
}

/** The worker lists those that wait for a person first: past any other one there are no more of them. */
export function isWaitingCut(open: OpenPullRequests | undefined): boolean {
  const lastBand = open?.pulls.at(-1)?.band ?? 'needs_you'
  return !!open?.isCut && lastBand === 'needs_you'
}
