import {
  type TriageAssignBody,
  triageActivity,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq, sql } from 'drizzle-orm'
import { authorizeTriageScope } from '../../queries/triage'
import { realtimeBus } from '../../realtime'

/**
 * Only someone who may triage the items themselves can be handed them. When and by whom an item was
 * decided stays as it was: handing it over is no decision, and must not make an old one count again.
 */
export const assignTriageItem = async (
  userId: string,
  body: TriageAssignBody,
): Promise<boolean> => {
  const authorized = await authorizeTriageScope(userId, body.scope)
  if (!authorized) return false
  let assigneeName: string | null = null
  if (body.assigneeUserId !== null) {
    if (!(await authorizeTriageScope(body.assigneeUserId, body.scope))) return false
    const [assignee] = await db
      .select({ name: user.name })
      .from(user)
      .where(eq(user.id, body.assigneeUserId))
    if (!assignee) return false
    assigneeName = assignee.name
  }

  const itemRefs = [...new Set([...(body.itemRefs ?? []), ...(body.itemRef ? [body.itemRef] : [])])]
  const item = (itemRef: string) => ({
    scope: authorized.scope,
    itemKind: body.itemKind,
    itemRef,
  })
  await db.transaction(async (tx) => {
    await tx
      .insert(triageState)
      .values(
        itemRefs.map((itemRef) => ({
          ...item(itemRef),
          status: 'open' as const,
          installationId: authorized.installationId,
          assigneeUserId: body.assigneeUserId,
          updatedBy: userId,
        })),
      )
      .onConflictDoUpdate({
        target: [triageState.scope, triageState.itemKind, triageState.itemRef],
        set: { assigneeUserId: body.assigneeUserId, updatedAt: sql`${triageState.updatedAt}` },
      })
    await tx.insert(triageActivity).values(
      itemRefs.map((itemRef) => ({
        ...item(itemRef),
        kind: 'assigned' as const,
        actorUserId: userId,
        // The name is kept as it was then, so the timeline reads right after a rename.
        data: { assigneeUserId: body.assigneeUserId, assigneeName },
      })),
    )
  })
  realtimeBus.publish(['triage'])
  return true
}
