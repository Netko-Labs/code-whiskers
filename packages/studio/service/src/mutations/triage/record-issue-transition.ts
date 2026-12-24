import { type IssueTransitionBody, triageActivity, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { lte, or } from 'drizzle-orm'
import { PROJECT_SCOPE_PREFIX } from '../../queries/triage'
import { DECISION_LAG_MS, UUID_PATTERN } from './constants'

const REOPENED = {
  status: 'open',
  resolveMode: null,
  archiveMode: null,
  archiveValue: null,
  snoozedUntil: null,
  updatedBy: null,
} as const

/**
 * Whiskers reopened an issue at ingest: a regression after a resolve, or an archive whose
 * condition ran out. The decision is already whiskers' state, so it lands mirrored.
 *
 * Whiskers posts until it hears back, so the entry takes the id of the event that caused it: a
 * repeat finds it there, changes nothing and answers false.
 */
export const recordIssueTransition = async (body: IssueTransitionBody): Promise<boolean> => {
  const item = {
    scope: `${PROJECT_SCOPE_PREFIX}${body.projectId}`,
    itemKind: 'issue',
    itemRef: body.issueId,
  } as const
  const now = new Date()
  const at = body.at ?? now
  return await db.transaction(async (tx) => {
    const [entry] = await tx
      .insert(triageActivity)
      .values({
        ...item,
        ...(body.eventId && UUID_PATTERN.test(body.eventId) && { id: body.eventId }),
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
        // moves `updated_at` too, but only a decision reaches whiskers and moves `mirrored_at`.
        setWhere: or(lte(triageState.updatedAt, decidedBy), lte(triageState.mirroredAt, decidedBy)),
      })
    return true
  })
}
