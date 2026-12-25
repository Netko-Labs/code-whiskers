import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import type { Transaction } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, exists, gt, isNotNull, isNull, ne, or } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { RepositoryName } from '../../shared/review-state'
import type { PullRequestFacts } from './types'

const TABLES = [pullRequestTable, reviewTable] as const

/**
 * A webhook from before a rename may come after one that knew the new name. What GitHub dated later
 * has the name of now.
 */
export async function underCurrentName(
  tx: Transaction,
  facts: PullRequestFacts,
): Promise<PullRequestFacts> {
  if (facts.repositoryId === null) return facts
  const [later] = await tx
    .select({ owner: pullRequestTable.owner, repo: pullRequestTable.repo })
    .from(pullRequestTable)
    .where(
      and(
        eq(pullRequestTable.repositoryId, facts.repositoryId),
        isNotNull(pullRequestTable.syncedAt),
        gt(pullRequestTable.updatedAt, facts.updatedAt),
      ),
    )
    .orderBy(desc(pullRequestTable.updatedAt))
    .limit(1)
  return { ...facts, ...later }
}

/**
 * A repository keeps its id when it is renamed or moved. Rows from before ids were kept get theirs
 * by name; then every row of the repository takes the name GitHub uses now, so rounds, history and
 * the console carry on.
 */
export async function followRepository(
  tx: Transaction,
  facts: PullRequestFacts,
  askedAs: RepositoryName,
): Promise<void> {
  const { owner, repo, repositoryId, installationId } = facts
  if (repositoryId === null) return
  const isRedirected = askedAs.owner !== owner || askedAs.repo !== repo
  for (const table of TABLES) {
    for (const name of isRedirected ? [facts, askedAs] : [facts]) {
      await tx
        .update(table)
        .set({ repositoryId, installationId })
        .where(
          and(eq(table.owner, name.owner), eq(table.repo, name.repo), isNull(table.repositoryId)),
        )
    }
  }

  const hasOldName = (table: (typeof TABLES)[number]) =>
    and(eq(table.repositoryId, repositoryId), or(ne(table.owner, owner), ne(table.repo, repo)))
  const current = alias(pullRequestTable, 'current')
  // Known under both names: the row under the current one has the later word.
  await tx.delete(pullRequestTable).where(
    and(
      hasOldName(pullRequestTable),
      exists(
        tx
          .select({ id: current.id })
          .from(current)
          .where(
            and(
              eq(current.owner, owner),
              eq(current.repo, repo),
              eq(current.number, pullRequestTable.number),
            ),
          ),
      ),
    ),
  )
  for (const table of TABLES) await tx.update(table).set({ owner, repo }).where(hasOldName(table))
}
