import { type TriageDecisionBody, triageActivity } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { authorizeTriageScope } from '../../queries/triage'
import { realtimeBus } from '../../realtime'
import { announceFindingDecision } from '../../whiskers'
import { FINDING_DECISION_TOPICS } from './constants'
import { setTriageState } from './set-triage-state'
import { historyOf } from './utils'

/**
 * Persists a decision only on a scope the user may triage — the scope is client-supplied, and
 * the reviewer trusts whatever lands under it.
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
    await setTriageState(
      {
        ...decision,
        snoozedUntil: decision.status === 'snoozed' ? decision.snoozedUntil : undefined,
        scope,
        installationId,
        updatedBy: userId,
      },
      tx,
    )
    if (!entry) return
    await tx
      .insert(triageActivity)
      .values({ scope, itemKind, itemRef, actorUserId: userId, ...entry })
  })
  if (itemKind === 'finding') {
    realtimeBus.publish(FINDING_DECISION_TOPICS)
    announceFindingDecision(scope, itemRef)
  } else {
    realtimeBus.publish(['triage'])
  }
  return true
}
