import { type TriageDecisionBody, triageActivity } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { authorizeTriageScope } from '../../queries/triage'
import { FINDING_DECISION_TOPICS, realtimeBus } from '../../realtime'
import { announceFindingDecision } from '../../whiskers'
import { noteFollowsFinding } from '../memory'
import { setTriageState } from './set-triage-state'
import { historyOf } from './utils'

/**
 * Persists a decision only on a scope the user may triage — the scope is client-supplied, and
 * the reviewer trusts whatever lands under it. A finding that is brought back takes the note of
 * whoever ignored it on GitHub out of memory.
 */
export const recordTriageDecision = async (
  userId: string,
  decision: TriageDecisionBody,
): Promise<boolean> => {
  const authorized = await authorizeTriageScope(userId, decision.scope)
  if (!authorized) return false

  const { itemKind, itemRef } = decision
  const { scope, installationId } = authorized
  const entry = historyOf(decision)
  await db.transaction(async (tx) => {
    const recorded = await setTriageState(
      {
        ...decision,
        snoozedUntil: decision.status === 'snoozed' ? decision.snoozedUntil : undefined,
        scope,
        installationId,
        updatedBy: userId,
      },
      tx,
    )
    if (entry) {
      await tx
        .insert(triageActivity)
        .values({ scope, itemKind, itemRef, actorUserId: userId, ...entry })
    }
    if (!recorded?.memoryNoteId) return
    await noteFollowsFinding(tx, recorded.memoryNoteId, decision.status !== 'open', { userId })
  })
  if (itemKind === 'finding') {
    realtimeBus.publish(FINDING_DECISION_TOPICS)
    announceFindingDecision(scope, itemRef)
  } else {
    realtimeBus.publish(['triage'])
  }
  return true
}
