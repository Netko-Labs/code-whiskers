import { type FindingDismissBody, type TriageItem, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq } from 'drizzle-orm'
import { findRepositoryBySlug } from '../../queries/memory'
import { FINDING_DECISION_TOPICS, realtimeBus } from '../../realtime'
import type { Transaction } from '../github'
import { keepNote, noteFollowsFinding } from '../memory'
import { setTriageState } from './set-triage-state'
import type { Dismissal } from './types'

async function isBroughtBackSince(tx: Transaction, item: TriageItem, saidAt: Date) {
  const [decision] = await tx
    .select({ status: triageState.status, updatedAt: triageState.updatedAt })
    .from(triageState)
    .where(
      and(
        eq(triageState.scope, item.scope),
        eq(triageState.itemKind, item.itemKind),
        eq(triageState.itemRef, item.itemRef),
      ),
    )
    .for('update')
  return decision?.status === 'open' && decision.updatedAt > saidAt
}

/**
 * A dismissal made on GitHub rather than in the console, with the don't-flag note it leaves. Whiskers
 * has already checked the commenter is a repo insider; studio only needs the repository to exist
 * under an installation. Whoever brought the finding back after it was said has the last word.
 */
export const dismissFinding = async ({
  repo: slug,
  file,
  title,
  note,
  learn,
  saidAt,
}: FindingDismissBody): Promise<Dismissal | 'brought-back' | null> => {
  const repo = await findRepositoryBySlug(slug)
  if (!repo) return null
  const item: TriageItem = {
    scope: `${repo.owner}/${repo.name}`,
    itemKind: 'finding',
    itemRef: `${file}:${title}`,
  }

  const dismissal = await db.transaction(async (tx) => {
    if (saidAt && (await isBroughtBackSince(tx, item, saidAt))) return 'brought-back'
    const decision = await setTriageState(
      {
        ...item,
        status: 'dismissed',
        note,
        installationId: repo.installationId,
        updatedBy: null,
      },
      tx,
    )
    if (!decision) return null
    const { id, memoryNoteId: noteId } = decision
    const actor = { label: learn?.actor ?? 'whiskers' }
    const lesson = learn && { ...learn, title }
    if (noteId && (await noteFollowsFinding(tx, noteId, true, actor, lesson))) return { noteId }
    if (!learn) return { noteId: null }

    const learned = await keepNote(tx, repo, {
      kind: 'dont_flag',
      paths: [file],
      source: 'review',
      ...learn,
    })
    const memoryNoteId = learned?.id ?? null
    await tx.update(triageState).set({ memoryNoteId }).where(eq(triageState.id, id))
    return { noteId: memoryNoteId }
  })
  if (dismissal && dismissal !== 'brought-back') realtimeBus.publish(FINDING_DECISION_TOPICS)
  return dismissal
}
