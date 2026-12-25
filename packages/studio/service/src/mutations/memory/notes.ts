import { isDeepStrictEqual } from 'node:util'
import {
  type MemoryNoteCreate,
  type MemoryNoteUpdate,
  memoryNote,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { isInstallationMember } from '../../queries/github'
import { changeNote } from './finding'
import { loadNote, lockNote, recordActivity, repositoryBelongs, snapshotOf } from './snapshot'
import type { MemoryChange, Note } from './types'

function actionOf(before: Note, { status }: MemoryNoteUpdate) {
  if (!status || status === before.status) return 'edited'
  return status === 'retired' ? 'retired' : 'restored'
}

export const createMemoryNote = async (
  userId: string,
  input: MemoryNoteCreate,
): Promise<{ id: string } | null> => {
  if (!(await isInstallationMember(userId, input.installationId))) return null
  if (!(await repositoryBelongs(input.repositoryId, input.installationId))) return null
  return await db.transaction(async (tx) => {
    const [note] = await tx
      .insert(memoryNote)
      .values({ ...input, source: 'human', authorUserId: userId })
      .returning()
    if (!note) return null
    await recordActivity(tx, 'created', { userId }, null, snapshotOf(note))
    return { id: note.id }
  })
}

/**
 * Anyone on the installation may edit its notes — they are the team's, not the author's. Saving a
 * note as it was, or retiring one a teammate just retired, records nothing.
 */
export const updateMemoryNote = async (
  userId: string,
  id: string,
  patch: MemoryNoteUpdate,
): Promise<MemoryChange | null> => {
  const note = await loadNote(id)
  if (!note || !(await isInstallationMember(userId, note.installationId))) return null
  if (patch.repositoryId !== undefined) {
    if (!(await repositoryBelongs(patch.repositoryId, note.installationId))) return null
  }
  const { result, findings } = await changeNote(id, userId, async (tx) => {
    const before = await lockNote(id, tx)
    if (!before) return null
    if (isDeepStrictEqual({ ...before, ...patch }, before)) return { activityId: null }
    const [after] = await tx.update(memoryNote).set(patch).where(eq(memoryNote.id, id)).returning()
    if (!after) return null
    const change = [snapshotOf(before), snapshotOf(after)] as const
    return { activityId: await recordActivity(tx, actionOf(before, patch), { userId }, ...change) }
  })
  return result && { ...result, findings }
}

export const deleteMemoryNote = async (
  userId: string,
  id: string,
): Promise<MemoryChange | null> => {
  const note = await loadNote(id)
  if (!note || !(await isInstallationMember(userId, note.installationId))) return null
  const { result, findings } = await changeNote(id, userId, async (tx) => {
    const [deleted] = await tx.delete(memoryNote).where(eq(memoryNote.id, id)).returning()
    if (!deleted) return null
    return {
      activityId: await recordActivity(tx, 'deleted', { userId }, snapshotOf(deleted), null),
    }
  })
  return result && { ...result, findings }
}
