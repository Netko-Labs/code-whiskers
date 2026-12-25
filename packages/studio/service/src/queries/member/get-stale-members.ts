import { account, organizationMember } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, lt } from 'drizzle-orm'
import type { StaleMember } from './types'

/**
 * Everyone with an installation GitHub last vouched for before this moment, once each: whoever
 * merged two GitHub accounts has both here, and the one they signed in with last counts.
 */
export const getStaleMembers = async (before: Date): Promise<StaleMember[]> =>
  await db
    .selectDistinctOn([account.userId], {
      userId: account.userId,
      githubAccountId: account.accountId,
    })
    .from(organizationMember)
    .innerJoin(
      account,
      and(eq(account.userId, organizationMember.userId), eq(account.providerId, 'github')),
    )
    .where(lt(organizationMember.syncedAt, before))
    .orderBy(account.userId, desc(account.updatedAt))
