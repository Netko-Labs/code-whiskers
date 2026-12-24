import { memoryActivity, memoryNote, repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq } from 'drizzle-orm'
import type { Action, Actor, Executor, NoteSnapshot } from './types'

export function snapshotOf(note: typeof memoryNote.$inferSelect): NoteSnapshot {
  return {
    id: note.id,
    installationId: note.installationId,
    repositoryId: note.repositoryId,
    kind: note.kind,
    body: note.body,
    paths: note.paths,
    source: note.source,
    sourceUrl: note.sourceUrl,
    authorUserId: note.authorUserId,
    authorLabel: note.authorLabel,
    status: note.status,
    uses: note.uses,
    lastUsedAt: note.lastUsedAt?.toISOString() ?? null,
    createdAt: note.createdAt.toISOString(),
  }
}

export async function loadNote(id: string) {
  const [note] = await db.select().from(memoryNote).where(eq(memoryNote.id, id)).limit(1)
  return note ?? null
}

/** Nobody changes it until the transaction ends, so what is recorded as before is what was there. */
export async function lockNote(id: string, tx: Executor) {
  const [note] = await tx.select().from(memoryNote).where(eq(memoryNote.id, id)).for('update')
  return note ?? null
}

export async function repositoryBelongs(
  repositoryId: number | null,
  installationId: number,
  executor: Executor = db,
): Promise<boolean> {
  if (repositoryId === null) return true
  const [row] = await executor
    .select({ id: repository.id })
    .from(repository)
    .where(and(eq(repository.id, repositoryId), eq(repository.installationId, installationId)))
    .limit(1)
  return Boolean(row)
}

export async function recordActivity(
  executor: Executor,
  action: Action,
  actor: Actor,
  before: NoteSnapshot | null,
  after: NoteSnapshot | null,
): Promise<string | null> {
  const note = after ?? before
  if (!note) return null
  const [entry] = await executor
    .insert(memoryActivity)
    .values({
      installationId: note.installationId,
      noteId: note.id,
      action,
      actorUserId: actor.userId ?? null,
      actorLabel: actor.label ?? null,
      before,
      after,
    })
    .returning({ id: memoryActivity.id })
  return entry?.id ?? null
}
