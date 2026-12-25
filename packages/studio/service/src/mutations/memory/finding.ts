import { isDeepStrictEqual } from 'node:util'
import { memoryNote, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, ne } from 'drizzle-orm'
import { FINDING_DECISION_TOPICS, realtimeBus } from '../../realtime'
import { announceFindingDecision } from '../../whiskers'
import type { Transaction } from '../github'
import { lockNote, recordActivity, snapshotOf } from './snapshot'
import type { Actor, Lesson, MovedFindings, Note } from './types'

/** What a later reason changes about a note. One that a person has reworded in Memory stays. */
function retold(note: Note, { title, body, sourceUrl }: Lesson) {
  const givesReason = (text: string) => text.startsWith(`${title} — `)
  const isAsLearned = note.body === title || givesReason(note.body)
  return isAsLearned && givesReason(body) && body !== note.body ? { body, sourceUrl } : {}
}

/**
 * A finding ignored on GitHub is dismissed and leaves a don't-flag note. One stands while the other
 * does, whichever of them a person takes back, and the note says the newest reason (`lesson`).
 */
export async function noteFollowsFinding(
  tx: Transaction,
  noteId: string,
  isDismissed: boolean,
  actor: Actor,
  lesson?: Lesson,
): Promise<boolean> {
  const before = await lockNote(noteId, tx)
  if (!before) return false
  const status = isDismissed ? ('active' as const) : ('retired' as const)
  const patch = { status, ...(lesson && retold(before, lesson)) }
  if (isDeepStrictEqual({ ...before, ...patch }, before)) return true
  const [after] = await tx
    .update(memoryNote)
    .set(patch)
    .where(eq(memoryNote.id, noteId))
    .returning()
  if (!after) return false
  const turned = isDismissed ? 'restored' : 'retired'
  const action = before.status === status ? 'edited' : turned
  await recordActivity(tx, action, actor, snapshotOf(before), snapshotOf(after))
  return true
}

async function findingsFollowNote(
  tx: Transaction,
  noteId: string,
  status: MovedFindings['status'],
  userId: string,
) {
  return await tx
    .update(triageState)
    .set({ status, updatedBy: userId })
    .where(and(eq(triageState.memoryNoteId, noteId), ne(triageState.status, status)))
    .returning({ scope: triageState.scope, itemRef: triageState.itemRef })
}

/**
 * Changes a note, and with it the finding it came from. The finding is locked first, as it is by
 * whoever decides about it, so that the two never wait for each other.
 */
export async function changeNote<T>(
  noteId: string,
  userId: string,
  change: (tx: Transaction) => Promise<T>,
): Promise<{ result: T; findings: MovedFindings | null }> {
  const { result, status, moved } = await db.transaction(async (tx) => {
    const isStanding = async () => (await lockNote(noteId, tx))?.status === 'active'
    await tx
      .select({ id: triageState.id })
      .from(triageState)
      .where(eq(triageState.memoryNoteId, noteId))
      .for('update')
    const before = await isStanding()
    const result = await change(tx)
    const after = await isStanding()
    const status: MovedFindings['status'] = after ? 'dismissed' : 'open'
    const moved = before === after ? [] : await findingsFollowNote(tx, noteId, status, userId)
    return { result, status, moved }
  })
  if (moved.length === 0) return { result, findings: null }
  realtimeBus.publish(FINDING_DECISION_TOPICS)
  for (const { scope, itemRef } of moved) announceFindingDecision(scope, itemRef)
  return { result, findings: { status, count: moved.length } }
}
