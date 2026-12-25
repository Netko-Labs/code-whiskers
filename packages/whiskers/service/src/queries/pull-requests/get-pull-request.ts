import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { isPullRequest, type ReviewedPull } from '../../shared/review-state'
import { bandOf, standing } from './band'
import type { BandedPull } from './types'

/** GitHub's last word on one pull request, and what it waits for. */
export const getPullRequest = async (pull: ReviewedPull): Promise<BandedPull | null> => {
  const [row] = await db
    .select({ pull: pullRequestTable, rank: standing.rank })
    .from(pullRequestTable)
    .leftJoinLateral(standing, sql`true`)
    .where(isPullRequest(pull))
    .limit(1)
  return row ? { ...row.pull, band: row.pull.state === 'open' ? bandOf(row.rank) : null } : null
}
