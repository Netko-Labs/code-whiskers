import {
  alertRule,
  installationRequest,
  LIVE_RULE_STATES,
  organization,
  organizationMember,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { isListedInstallation } from '../../queries/installation'
import { realtimeBus, SYNC_TOPICS } from '../../realtime'
import type { Transaction } from '../github'
import { lockApprovals, saveApprovals } from './approvals'
import { dropRequests, noteRequests, requestFrom, setRequestIgnored } from './requests'
import type { InstallationDecision } from './types'

/** Whoever decides needs a way in that does not hang on the decision, or they lock themselves out. */
async function hasOtherWayIn(
  tx: Transaction,
  userId: string,
  installationId: number,
): Promise<boolean> {
  const [row] = await tx
    .select({ installationId: organizationMember.installationId })
    .from(organizationMember)
    .where(
      and(
        eq(organizationMember.userId, userId),
        ne(organizationMember.installationId, installationId),
        isListedInstallation(organizationMember.installationId),
      ),
    )
    .limit(1)
  return !!row
}

/** Its people and repositories arrive with their own next sync; only the installation itself is known. */
async function letIn(tx: Transaction, installationId: number): Promise<boolean> {
  const [request] = await tx
    .select()
    .from(installationRequest)
    .where(eq(installationRequest.installationId, installationId))
    .limit(1)
  if (!request) return false
  const { accountId, login, avatarUrl, accountType } = request
  await tx
    .insert(organization)
    .values({ installationId, accountId, login, avatarUrl, accountType })
    .onConflictDoNothing()
  await dropRequests(tx, [installationId])
  return true
}

/** Everyone who came through it loses access; what was set up on it stays, with its rules muted. */
async function takeBack(tx: Transaction, installationId: number): Promise<void> {
  const [row] = await tx
    .select()
    .from(organization)
    .where(eq(organization.installationId, installationId))
    .limit(1)
  if (row) await noteRequests(tx, [requestFrom(row)])
  await setRequestIgnored(tx, installationId)
  await tx.delete(organizationMember).where(eq(organizationMember.installationId, installationId))
  await tx
    .update(alertRule)
    .set({ state: 'muted', updatedAt: new Date() })
    .where(
      and(eq(alertRule.installationId, installationId), inArray(alertRule.state, LIVE_RULE_STATES)),
    )
}

/** A member lets an installation in, ignores one that waits, or takes back an earlier approval. */
export const decideInstallation = async (
  userId: string,
  installationId: number,
  isAllowed: boolean,
): Promise<InstallationDecision> => {
  const decision = await db.transaction(async (tx): Promise<InstallationDecision> => {
    const approved = await lockApprovals(tx)
    const isIn = approved.includes(installationId)
    if (isIn && isAllowed) return 'done'
    if (!(await hasOtherWayIn(tx, userId, installationId))) return 'no-standing'
    if (isAllowed) {
      if (!(await letIn(tx, installationId))) return 'unknown'
      await saveApprovals(tx, [...approved, installationId], userId)
      return 'done'
    }
    if (!isIn) return (await setRequestIgnored(tx, installationId)) ? 'done' : 'unknown'
    await takeBack(tx, installationId)
    await saveApprovals(
      tx,
      approved.filter((id) => id !== installationId),
      userId,
    )
    return 'done'
  })
  if (decision === 'done') realtimeBus.publish(SYNC_TOPICS)
  return decision
}
