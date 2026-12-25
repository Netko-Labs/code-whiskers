import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import type { Transaction } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, exists, gt, isNotNull, isNull, ne, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { RepositoryName } from '../../shared/review-state'
import type { PullRequestFacts, RepositoryMove } from './types'

const TABLES = [pullRequestTable, reviewTable] as const

const hasOtherName = (
  table: (typeof TABLES)[number],
  repositoryId: number,
  { owner, repo }: RepositoryName,
) => and(eq(table.repositoryId, repositoryId), or(ne(table.owner, owner), ne(table.repo, repo)))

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
  facts: Pick<PullRequestFacts, 'owner' | 'repo' | 'repositoryId' | 'installationId'>,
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

  const current = alias(pullRequestTable, 'current')
  const former = alias(pullRequestTable, 'former')
  // Another repository had the name before, and GitHub's next word on its pull request brings its own.
  await tx.delete(pullRequestTable).where(
    and(
      eq(pullRequestTable.owner, owner),
      eq(pullRequestTable.repo, repo),
      ne(pullRequestTable.repositoryId, repositoryId),
      exists(
        tx
          .select({ id: former.id })
          .from(former)
          .where(
            and(eq(former.repositoryId, repositoryId), eq(former.number, pullRequestTable.number)),
          ),
      ),
    ),
  )
  // Known under both names: the row under the current one has the later word.
  await tx.delete(pullRequestTable).where(
    and(
      hasOtherName(pullRequestTable, repositoryId, facts),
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
  const today = { owner, repo, ...(installationId !== null && { installationId }) }
  for (const table of TABLES) {
    await tx
      .update(table)
      .set(today)
      .where(hasOtherName(table, repositoryId, facts))
  }
}

/**
 * The same for all that have new names. They step aside first: one may have the name another just
 * gave up, and two may have swapped theirs.
 */
export async function followRepositories(tx: Transaction, moves: RepositoryMove[]): Promise<void> {
  for (const { id, from } of moves) {
    for (const table of TABLES) {
      await tx
        .update(table)
        .set({ repositoryId: id })
        .where(
          and(eq(table.owner, from.owner), eq(table.repo, from.repo), isNull(table.repositoryId)),
        )
    }
  }
  for (const { id, to } of moves) {
    for (const table of TABLES) {
      await tx
        .update(table)
        .set({ repo: sql`${`${id}:`} || ${table.repo}` })
        .where(hasOtherName(table, id, to))
    }
  }
  for (const { id, to, installationId } of moves) {
    await followRepository(tx, { ...to, repositoryId: id, installationId }, to)
  }
}
