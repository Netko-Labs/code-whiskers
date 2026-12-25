import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq } from 'drizzle-orm'
import type { RepositoryName, ReviewedPull } from '../../shared/review-state'

/** The open pull requests with this commit as their head: a branch can be offered to several others. */
export const getOpenPullRequestsOn = async (
  { owner, repo }: RepositoryName,
  headSha: string,
): Promise<number[]> => {
  const pulls = await db
    .select({ number: pullRequestTable.number })
    .from(pullRequestTable)
    .where(
      and(
        eq(pullRequestTable.owner, owner),
        eq(pullRequestTable.repo, repo),
        eq(pullRequestTable.state, 'open'),
        eq(pullRequestTable.headSha, headSha),
      ),
    )
  return pulls.map(({ number }) => number)
}

/** A pull request and the other open ones with this commit as their head: they share one check. */
export const getPullRequestsSharing = async (
  pull: ReviewedPull,
  headSha: string,
): Promise<ReviewedPull[]> => {
  const others = await getOpenPullRequestsOn(pull, headSha)
  return [...new Set([pull.prNumber, ...others])].map((prNumber) => ({ ...pull, prNumber }))
}
