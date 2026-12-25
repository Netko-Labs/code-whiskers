import { memoryActivity, memoryNote } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { isInstallationMember } from '../../queries/github'
import type { Transaction } from '../github'
import { changeNote } from './finding'
import { lockNote, recordActivity, repositoryBelongs, snapshotOf } from './snapshot'
import type { Action, MemoryUndo, Note, NoteSnapshot, UndoOutcome } from './types'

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

/** The note a change was about, for who may see it. */
async function noteWithinReach(userId: string, activityId: string): Promise<string | null> {
  const [entry] = await db
    .select({ installationId: memoryActivity.installationId, noteId: memoryActivity.noteId })
    .from(memoryActivity)
    .where(eq(memoryActivity.id, activityId))
    .limit(1)
  return entry && (await isInstallationMember(userId, entry.installationId)) ? entry.noteId : null
}

/**
 * A deleted note comes back under its old id; one that is there gets its old content. Retiring it
 * was a decision of its own, and the finding it came from went along, so it stays retired unless
 * that is the change taken back.
 */
async function putBack(
  tx: Transaction,
  before: NoteSnapshot,
  changedTo: NoteSnapshot | null,
  installationId: number,
  current: Note | null,
): Promise<Note | undefined> {
  const { repositoryId, kind, body, paths, sourceUrl, status } = before
  const turned = status !== changedTo?.status && { status }
  const [note] = current
    ? await tx
        .update(memoryNote)
        .set({ repositoryId, kind, body, paths, sourceUrl, ...turned })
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
): Promise<MemoryUndo> => {
  const noteId = await noteWithinReach(userId, activityId)
  if (!noteId) return { outcome: 'missing', findings: null }

  const { result, findings } = await changeNote<UndoOutcome>(noteId, userId, async (tx) => {
    const [entry] = await tx
      .select()
      .from(memoryActivity)
      .where(eq(memoryActivity.id, activityId))
      .for('update')
    if (!entry || entry.undoneAt) return 'already-undone'
    const { installationId } = entry
    const before = entry.before as NoteSnapshot | null
    const changedTo = entry.after as NoteSnapshot | null
    const current = await lockNote(entry.noteId, tx)
    if (before && !(await repositoryBelongs(before.repositoryId, installationId, tx))) {
      return 'repository-gone'
    }
    if (changedTo && !current) return 'note-gone'
    let after: Note | undefined
    if (before) {
      after = await putBack(tx, before, changedTo, installationId, current)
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
  return { outcome: result, findings }
}
