import { type MemoryLearn, memoryNote } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { findRepositoryBySlug, type RepositoryRef } from '../../queries/memory'
import type { Transaction } from '../github'
import { recordActivity, snapshotOf } from './snapshot'

function isSameSet(some: string[], others: string[]): boolean {
  const [a, b] = [new Set(some), new Set(others)]
  return a.size === b.size && some.every((one) => b.has(one))
}

/** The active note that says just this about the same files, or a new one. */
export async function keepNote(
  tx: Transaction,
  repo: RepositoryRef,
  input: Omit<MemoryLearn, 'repo'>,
): Promise<{ id: string } | null> {
  const alike = await tx
    .select({ id: memoryNote.id, paths: memoryNote.paths })
    .from(memoryNote)
    .where(
      and(
        eq(memoryNote.repositoryId, repo.id),
        eq(memoryNote.kind, input.kind),
        eq(memoryNote.status, 'active'),
        eq(sql`lower(${memoryNote.body})`, input.body.toLowerCase()),
      ),
    )
  const existing = alike.find(({ paths }) => isSameSet(paths, input.paths))
  if (existing) return { id: existing.id }
  const [note] = await tx
    .insert(memoryNote)
    .values({
      installationId: repo.installationId,
      repositoryId: repo.id,
      kind: input.kind,
      body: input.body,
      paths: input.paths,
      source: input.source,
      sourceUrl: input.sourceUrl ?? null,
      authorLabel: input.actor,
    })
    .returning()
  if (!note) return null
  await recordActivity(tx, 'created', { label: input.actor }, null, snapshotOf(note))
  return { id: note.id }
}

/**
 * A note whiskers learned on its own. It applies immediately; the activity log is where a human
 * audits and undoes it. The same lesson twice is one note, not two; about another file it is its
 * own.
 */
export const learnMemoryNote = async (input: MemoryLearn): Promise<{ id: string } | null> => {
  const repo = await findRepositoryBySlug(input.repo)
  if (!repo) return null
  return await db.transaction((tx) => keepNote(tx, repo, input))
}

/**
 * The reviewer read these notes for a review; how often a note is used is how it earns trust. Two
 * reviews may name the same notes at once: locked in one order, neither holds what the other needs.
 */
export const markMemoryUsed = async (ids: string[]): Promise<void> => {
  if (ids.length === 0) return
  const inOrder = db
    .select({ id: memoryNote.id })
    .from(memoryNote)
    .where(inArray(memoryNote.id, ids))
    .orderBy(memoryNote.id)
    .for('no key update')
  await db
    .update(memoryNote)
    .set({ uses: sql`${memoryNote.uses} + 1`, lastUsedAt: new Date() })
    .where(inArray(memoryNote.id, inOrder))
}
