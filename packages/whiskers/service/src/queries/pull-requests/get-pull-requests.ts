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
import { and, count, countDistinct, desc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { isPullRequestOfReview } from '../../shared/review-state'
import { listReviews } from '../reviews/list-reviews'
import { bandOf, bandRank, standing } from './band'
import { isAfter, isAskedFor } from './conditions'
import { NO_FINDINGS, SHOWN_COLUMNS } from './constants'
import { findingCountsOf } from './finding-counts'
import { roundsOf } from './rounds'

const newestReview = (as: string, condition?: SQL) =>
  db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(and(isPullRequestOfReview, condition))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
    .as(as)

const countByState = async (condition: SQL | undefined): Promise<PullRequestList['counts']> => {
  const counts = { open: 0, closed: 0, merged: 0 }
  const rows = await db
    .select({ state: pullRequestTable.state, count: count() })
    .from(pullRequestTable)
    .where(condition)
    .groupBy(pullRequestTable.state)
  for (const row of rows) counts[row.state] = row.count
  return counts
}

const countByBand = async (condition: SQL | undefined) => {
  const bands = { needs_you: 0, in_loop: 0, ready: 0, unread: 0 }
  const rows = await db
    .select({ rank: standing.rank, count: count() })
    .from(pullRequestTable)
    .leftJoinLateral(standing, sql`true`)
    .where(and(condition, eq(pullRequestTable.state, 'open')))
    .groupBy(standing.rank)
  for (const { rank, count } of rows) bands[bandOf(rank)] += count
  return bands
}

/**
 * One entry per pull request, with its newest review and the newest one that reached a verdict: the
 * open ones by what they wait for, and the most recently active first. A page starts after the row
 * the last one ended on, so what moves to the top in between neither repeats nor hides an entry
 * further down.
 */
export const getPullRequests = async (query: PullRequestListQuery): Promise<PullRequestList> => {
  const { state, status, cursor, limit } = query
  const isOpen = state === 'open'
  const known = REVIEW_STATUSES.filter((name) => !status || status.includes(name))
  const latest = newestReview('latest', inArray(reviewTable.status, known))
  const settled = newestReview('settled', eq(reviewTable.status, 'completed'))
  const pushes = db
    .select({ count: countDistinct(reviewTable.headSha).as('push_count') })
    .from(reviewTable)
    .where(isPullRequestOfReview)
    .as('pushes')

  const [found, counts, bands] = await Promise.all([
    db
      .select({
        pull: SHOWN_COLUMNS,
        rank: standing.rank,
        latestId: latest.id,
        settledId: settled.id,
        pushes: pushes.count,
      })
      .from(pullRequestTable)
      .leftJoinLateral(standing, sql`true`)
      .leftJoinLateral(latest, sql`true`)
      .leftJoinLateral(settled, sql`true`)
      .leftJoinLateral(pushes, sql`true`)
      .where(
        and(
          isAskedFor(query),
          state === 'all' ? undefined : eq(pullRequestTable.state, state),
          isAfter(cursor),
        ),
      )
      .orderBy(
        ...(isOpen ? [bandRank] : []),
        desc(pullRequestTable.updatedAt),
        desc(pullRequestTable.id),
      )
      .limit(limit + 1),
    countByState(isAskedFor(query)),
    isOpen ? countByBand(isAskedFor(query)) : null,
  ])

  const page = found.slice(0, limit)
  const ids = [...new Set(page.flatMap(({ latestId, settledId }) => [latestId, settledId]))]
  const [reviews, rounds] = await Promise.all([
    listReviews(
      inArray(
        reviewTable.id,
        ids.filter((id) => id !== null),
      ),
      ids.length,
    ),
    roundsOf(page.map(({ pull }) => pull.id)),
  ])
  const byId = new Map<string | null, ReviewListItem>(reviews.map((item) => [item.id, item]))
  const pulls = page.map(({ pull, rank, latestId, settledId, pushes }) => ({
    ...pull,
    band: pull.state === 'open' ? bandOf(rank) : null,
    latest: byId.get(latestId) ?? null,
    settled: byId.get(settledId) ?? null,
    rounds: rounds.get(pull.id) ?? [],
    pushes: pushes ?? 0,
  }))
  const findings = await findingCountsOf(pulls)
  const last = page.at(-1)
  return {
    pullRequests: pulls.map((pull) => ({ ...pull, ...(findings.get(pull.id) ?? NO_FINDINGS) })),
    nextCursor:
      found.length > limit && last
        ? PullRequestCursorSchema.encode({
            ...last.pull,
            band: isOpen ? bandOf(last.rank) : undefined,
          })
        : null,
    total: state === 'all' ? counts.open + counts.closed + counts.merged : counts[state],
    counts,
    bands,
  }
}
