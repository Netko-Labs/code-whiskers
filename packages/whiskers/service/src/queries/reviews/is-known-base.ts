import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq } from 'drizzle-orm'
import type { ReviewedPull } from '../../shared/review-state'
import { isNamed } from './utils'

/**
 * Whether a pull request still goes into the branch its reviews were about, as far as we know one.
 * Asked with GitHub's word as of now, which may be ahead of the webhook that has it read again.
 */
export const isKnownBase = async (
  { owner, repo, prNumber }: ReviewedPull,
  baseRef: string,
): Promise<boolean> => {
  const [pull] = await db
    .select({ baseRef: pullRequestTable.baseRef })
    .from(pullRequestTable)
    .where(
      and(
        isNamed(pullRequestTable.owner, owner),
        isNamed(pullRequestTable.repo, repo),
        eq(pullRequestTable.number, prNumber),
      ),
    )
    .orderBy(desc(pullRequestTable.updatedAt))
    .limit(1)
  return !pull?.baseRef || pull.baseRef === baseRef
}
