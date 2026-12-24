import { account, organizationMember } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, lt } from 'drizzle-orm'
import type { StaleMember } from './types'

/** Everyone with an installation GitHub last vouched for before this moment. */
export const getStaleMembers = async (before: Date): Promise<StaleMember[]> =>
  await db
    .selectDistinct({ userId: account.userId, githubAccountId: account.accountId })
    .from(organizationMember)
    .innerJoin(
      account,
      and(eq(account.userId, organizationMember.userId), eq(account.providerId, 'github')),
    )
    .where(lt(organizationMember.syncedAt, before))
