import { triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import type { Transaction } from '../github'
import type { RecordedDecision } from './types'

export type TriageInput = typeof triageState.$inferInsert

/**
 * One row per (scope, kind, ref) — the latest decision wins. The assignee is only touched when
 * the caller says so: resolving an item must not quietly unassign it.
 */
export const setTriageState = async (
  input: TriageInput,
  executor: Pick<Transaction, 'insert'> = db,
): Promise<RecordedDecision | undefined> => {
  const [row] = await executor
    .insert(triageState)
    .values(input)
    .onConflictDoUpdate({
      target: [triageState.scope, triageState.itemKind, triageState.itemRef],
      set: {
        status: input.status,
        snoozedUntil: input.snoozedUntil ?? null,
        resolveMode: input.resolveMode ?? null,
        archiveMode: input.archiveMode ?? null,
        archiveValue: input.archiveValue ?? null,
        note: input.note ?? null,
        updatedBy: input.updatedBy ?? null,
        updatedAt: new Date(),
        // Issue decisions made here still reach whiskers: the mirror sweep picks them up.
        mirroredAt: null,
        ...(input.assigneeUserId !== undefined && { assigneeUserId: input.assigneeUserId }),
      },
    })
    .returning({ id: triageState.id, memoryNoteId: triageState.memoryNoteId })
  return row
}
