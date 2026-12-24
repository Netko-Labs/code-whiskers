import { memoryActivity, memoryNote } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { isInstallationMember } from '../../queries/github'
import type { Transaction } from '../github'
import { lockNote, recordActivity, repositoryBelongs, snapshotOf } from './snapshot'
import type { Action, Note, NoteSnapshot, UndoOutcome } from './types'

/** What a note can come out of: taking one of these back takes the note away. */
const MAKES_A_NOTE: Action[] = ['created', 'undone']

const dateOf = (iso: string | null | undefined) => (iso ? new Date(iso) : null)

/** A deleted note with its use count and age, under the installation the activity followed. */
function revivedRowOf(before: NoteSnapshot, installationId: number) {
  const { lastUsedAt, createdAt, ...note } = before
  return {
    ...note,
    installationId,
    lastUsedAt: dateOf(lastUsedAt),
    createdAt: dateOf(createdAt) ?? undefined,
  }
}

async function isWithinReach(userId: string, activityId: string): Promise<boolean> {
  const [entry] = await db
    .select({ installationId: memoryActivity.installationId })
    .from(memoryActivity)
    .where(eq(memoryActivity.id, activityId))
    .limit(1)
  return Boolean(entry && (await isInstallationMember(userId, entry.installationId)))
}

/** A deleted note comes back under its old id; one that is there gets its old content. */
async function putBack(
  tx: Transaction,
  before: NoteSnapshot,
  installationId: number,
  current: Note | null,
): Promise<Note | undefined> {
  const { repositoryId, kind, body, paths, status } = before
  const [note] = current
    ? await tx
        .update(memoryNote)
        .set({ repositoryId, kind, body, paths, status })
        .where(eq(memoryNote.id, current.id))
        .returning()
    : await tx.insert(memoryNote).values(revivedRowOf(before, installationId)).returning()
  return note
}

/**
 * Puts a note back the way it was before one change: a creation is removed, a deletion or an edit
 * restores what was there. Only the change that took a note away brings it back, so an older edit
 * never undoes a deletion on the side. An undo is a change too, so what it replaced is never lost.
 * The entry stays locked until it is marked, so of two undos at once one happens.
 */
export const undoMemoryActivity = async (
  userId: string,
  activityId: string,
): Promise<UndoOutcome> => {
  if (!(await isWithinReach(userId, activityId))) return 'missing'

  return await db.transaction(async (tx) => {
    const [entry] = await tx
      .select()
      .from(memoryActivity)
      .where(eq(memoryActivity.id, activityId))
      .for('update')
    if (!entry || entry.undoneAt) return 'already-undone'
    const { installationId } = entry
    const before = entry.before as NoteSnapshot | null
    const current = await lockNote(entry.noteId, tx)
    if (before && !(await repositoryBelongs(before.repositoryId, installationId, tx))) {
      return 'repository-gone'
    }
    if (entry.after && !current) return 'note-gone'
    let after: Note | undefined
    if (before) {
      after = await putBack(tx, before, installationId, current)
    } else if (current && MAKES_A_NOTE.includes(entry.action)) {
      await tx.delete(memoryNote).where(eq(memoryNote.id, current.id))
    } else {
      return 'already-undone'
    }
    await recordActivity(
      tx,
      'undone',
      { userId },
      current && snapshotOf(current),
      after ? snapshotOf(after) : null,
    )
    await tx
      .update(memoryActivity)
      .set({ undoneAt: new Date() })
      .where(eq(memoryActivity.id, entry.id))
    return 'done'
  })
}
