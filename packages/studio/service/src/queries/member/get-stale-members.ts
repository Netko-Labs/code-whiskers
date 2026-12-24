import { organizationMember, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq, lt } from 'drizzle-orm'
import type { StaleMember } from './types'

/** Everyone with an installation GitHub last vouched for before this moment. */
export const getStaleMembers = async (before: Date): Promise<StaleMember[]> =>
  await db
    .selectDistinct({ userId: user.id, githubLogin: user.githubLogin })
    .from(organizationMember)
    .innerJoin(user, eq(user.id, organizationMember.userId))
    .where(lt(organizationMember.syncedAt, before))
