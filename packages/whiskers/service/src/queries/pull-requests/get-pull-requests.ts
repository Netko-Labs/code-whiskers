import {
  PullRequestCursorSchema,
  type PullRequestList,
  type PullRequestListQuery,
  pullRequestTable,
  REVIEW_STATUSES,
  type ReviewListItem,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, inArray, lt, or, type SQL, sql } from 'drizzle-orm'
import { isPullRequestOfReview } from '../../shared/review-state'
import { listReviews } from '../reviews/list-reviews'

const newestReview = (as: string, condition?: SQL) =>
  db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(and(isPullRequestOfReview, condition))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
    .as(as)

const inRepository = (repository: string | undefined): SQL | undefined =>
  repository
    ? eq(
        sql`lower(${pullRequestTable.owner} || '/' || ${pullRequestTable.repo})`,
        repository.toLowerCase(),
      )
    : undefined

/**
 * One entry per pull request, the most recently active first, with its newest review and the newest
 * one that reached a verdict. A page starts after the row the last one ended on, so what moves to
 * the top in between neither repeats nor hides an entry further down.
 */
export const getPullRequests = async ({
  state,
  repository,
  status,
  cursor,
  limit,
}: PullRequestListQuery): Promise<PullRequestList> => {
  const known = REVIEW_STATUSES.filter((name) => !status || status.includes(name))
  const latest = newestReview('latest', inArray(reviewTable.status, known))
  const settled = newestReview('settled', eq(reviewTable.status, 'completed'))
  const pushes = db
    .select({ count: count().as('push_count') })
    .from(reviewTable)
    .where(isPullRequestOfReview)
    .as('pushes')

  const [found, byState] = await Promise.all([
    db
      .select({
        pull: pullRequestTable,
        latestId: latest.id,
        settledId: settled.id,
        pushes: pushes.count,
      })
      .from(pullRequestTable)
      .leftJoinLateral(latest, sql`true`)
      .leftJoinLateral(settled, sql`true`)
      .leftJoinLateral(pushes, sql`true`)
      .where(
        and(
          inRepository(repository),
          state === 'all' ? undefined : eq(pullRequestTable.state, state),
          cursor &&
            or(
              lt(pullRequestTable.updatedAt, cursor.updatedAt),
              and(
                eq(pullRequestTable.updatedAt, cursor.updatedAt),
                lt(pullRequestTable.id, cursor.id),
              ),
            ),
        ),
      )
      .orderBy(desc(pullRequestTable.updatedAt), desc(pullRequestTable.id))
      .limit(limit + 1),
    db
      .select({ state: pullRequestTable.state, count: count() })
      .from(pullRequestTable)
      .where(inRepository(repository))
      .groupBy(pullRequestTable.state),
  ])

  const page = found.slice(0, limit)
  const ids = [...new Set(page.flatMap(({ latestId, settledId }) => [latestId, settledId]))]
  const reviews = await listReviews(
    inArray(
      reviewTable.id,
      ids.filter((id) => id !== null),
    ),
    ids.length,
  )
  const byId = new Map<string | null, ReviewListItem>(reviews.map((item) => [item.id, item]))
  const counts = { open: 0, closed: 0, merged: 0 }
  for (const row of byState) counts[row.state] = row.count
  const last = page.at(-1)?.pull
  return {
    pullRequests: page.map(({ pull, latestId, settledId, pushes }) => ({
      ...pull,
      latest: byId.get(latestId) ?? null,
      settled: byId.get(settledId) ?? null,
      pushes: pushes ?? 0,
    })),
    nextCursor: found.length > limit && last ? PullRequestCursorSchema.encode(last) : null,
    total: state === 'all' ? counts.open + counts.closed + counts.merged : counts[state],
    counts,
  }
}
