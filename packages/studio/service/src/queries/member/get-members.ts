import { organization, organizationMember, session, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq, inArray, max } from 'drizzle-orm'
import { isApprovedInstallation } from '../installation'
import type { Member } from './types'
import { membersFromRows } from './utils'

/** Everyone an approved installation lets in, with the ones that do. */
export const getMembers = async (): Promise<Member[]> => {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      image: user.image,
      githubLogin: user.githubLogin,
      login: organization.login,
      syncedAt: organizationMember.syncedAt,
    })
    .from(organizationMember)
    .innerJoin(user, eq(user.id, organizationMember.userId))
    .innerJoin(organization, eq(organization.installationId, organizationMember.installationId))
    .where(isApprovedInstallation(organizationMember.installationId))
    .orderBy(organization.login)

  const ids = [...new Set(rows.map((row) => row.id))]
  const sessions = ids.length
    ? await db
        .select({ userId: session.userId, lastActiveAt: max(session.updatedAt) })
        .from(session)
        .where(inArray(session.userId, ids))
        .groupBy(session.userId)
    : []
  const lastActive = new Map(
    sessions.flatMap((row) => (row.lastActiveAt ? [[row.userId, row.lastActiveAt] as const] : [])),
  )
  return membersFromRows(rows, lastActive)
}
