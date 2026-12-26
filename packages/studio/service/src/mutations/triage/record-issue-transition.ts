import { type IssueTransitionBody, triageActivity, triageState } from '@code-whiskers/studio-domain'
import { lte, or } from 'drizzle-orm'
import { PROJECT_SCOPE_PREFIX } from '../../queries/triage'
import type { Transaction } from '../github'
import { DECISION_LAG_MS, UUID_PATTERN } from './constants'

const REOPENED = {
  status: 'open',
  resolveMode: null,
  archiveMode: null,
  archiveValue: null,
  snoozedUntil: null,
  updatedBy: null,
} as const

/** Of the event that caused it, or, where only the time of a snooze was over, of that moment. */
const entryIdOf = ({ issueId, kind, eventId }: IssueTransitionBody, at: Date): string =>
  eventId && UUID_PATTERN.test(eventId)
    ? eventId
    : Bun.randomUUIDv5(`${kind} ${issueId} ${at.toISOString()}`, 'url')

/**
 * Whiskers reopened an issue: a regression after a resolve, or an archive whose condition ran out.
 * The decision is already whiskers' state, so it lands mirrored.
 *
 * Whiskers posts until it hears back, so the entry has an id of its cause: a repeat finds it there,
 * changes nothing and answers false.
 */
export const recordIssueTransition = async (
  tx: Transaction,
  body: IssueTransitionBody,
): Promise<boolean> => {
  const item = {
    scope: `${PROJECT_SCOPE_PREFIX}${body.projectId}`,
    itemKind: 'issue',
    itemRef: body.issueId,
  } as const
  const now = new Date()
  const at = body.at ?? now
  const [entry] = await tx
    .insert(triageActivity)
    .values({
      ...item,
      id: entryIdOf(body, at),
      kind: body.kind,
      actorUserId: null,
      data: { eventId: body.eventId ?? null, release: body.release ?? null },
      createdAt: at,
    })
    .onConflictDoNothing({ target: triageActivity.id })
    .returning({ id: triageActivity.id })
  if (!entry) return false

  const reopened = { ...REOPENED, updatedAt: now, mirroredAt: now }
  const decidedBy = new Date(at.getTime() + DECISION_LAG_MS)
  await tx
    .insert(triageState)
    .values({ ...item, ...reopened })
    .onConflictDoUpdate({
      target: [triageState.scope, triageState.itemKind, triageState.itemRef],
      set: reopened,
      // A post that arrives late must not undo what somebody decided in the meantime. Assigning
      // once moved `updated_at` too; only a decision ever reached whiskers and moved `mirrored_at`.
      setWhere: or(lte(triageState.updatedAt, decidedBy), lte(triageState.mirroredAt, decidedBy)),
    })
  return true
}
