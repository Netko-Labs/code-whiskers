import {
  DEFAULT_RELEASE_PAGE,
  RELEASE_ISSUE_LISTS,
  type ReleaseCommit,
  type ReleaseDetailQuery,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import {
  commitTargetOf,
  compareUrlOf,
  MAX_RELEASE_COMMITS,
  pairKey,
  previousShaOf,
  requestCommitSync,
  suspectMatchesOf,
} from '../../releases'
import { DAY_MS } from '../../shared/time'
import type { Row } from '../shared/sql'
import { TREND_DAYS } from '../tracker/constants'
import type { IssueRow } from '../tracker/types'
import { trendStartOf } from '../tracker/utils'
import { findRelease } from './find-release'
import { releaseDeployPageOf } from './get-release-deploys'
import { commitsOf, inAppFramesOf, reviewVerdictsOf } from './release-commits'
import { releaseCurrentsOf } from './release-currents'
import { neighboursOf, releaseIssuePageOf } from './release-issues'
import { eventStatsOf, newestDeploysOf, trendsOf } from './release-reads'
import type { CommitView, ReleaseDetail, ReleaseKey } from './types'
import { releaseEnvironmentsOf } from './utils'

const FIRST_PAGE = { limit: DEFAULT_RELEASE_PAGE }

async function environmentCountsOf({ projectId, version }: ReleaseKey) {
  const rows = (await db.execute(sql`
    select environment, count(*)::int as n from event
    where project_id = ${projectId} and release = ${version} and environment is not null
    group by environment`)) as Row[]
  return new Map(rows.map((row) => [String(row.environment), Number(row.n)]))
}

/** Commits with their pull request's review, and the new issues whose stack each one touched. */
async function commitViewsOf(
  commits: Omit<ReleaseCommit, 'releaseId'>[],
  repository: string | null,
  newIssues: IssueRow[],
): Promise<CommitView[]> {
  const [verdicts, frames] = await Promise.all([
    reviewVerdictsOf(
      repository,
      commits.flatMap((commit) => (commit.prNumber ? [commit.prNumber] : [])),
    ),
    inAppFramesOf(newIssues.map((issue) => issue.id)),
  ])
  const suspects = new Map<string, string[]>()
  for (const [issueId, paths] of frames) {
    for (const match of suspectMatchesOf(commits, paths)) {
      suspects.set(match.sha, [...(suspects.get(match.sha) ?? []), issueId])
    }
  }
  return commits.map((commit) => ({
    ...commit,
    review: commit.prNumber ? (verdicts.get(commit.prNumber) ?? null) : null,
    suspectIssueIds: suspects.get(commit.sha) ?? [],
  }))
}

/** One release read for a human: what it brought, what went into it, and where it runs. */
export const getRelease = async (query: ReleaseDetailQuery): Promise<ReleaseDetail | null> => {
  const found = await findRelease(query)
  if (!found) return null
  const { release, projectRepository } = found
  const target = commitTargetOf(release, projectRepository)
  const key = { projectId: release.projectId, version: release.version }
  const id = pairKey(key.projectId, key.version)
  const now = new Date()

  const [neighbours, currents, stats, trends, eventCounts, commits, newestDeploys, base] =
    await Promise.all([
      neighboursOf(release),
      releaseCurrentsOf([release.projectId]),
      eventStatsOf([key]),
      trendsOf([key], now),
      environmentCountsOf(key),
      commitsOf(release.id),
      newestDeploysOf([release.id]),
      target.repository ? previousShaOf(release, target.repository, projectRepository) : null,
    ])
  const [introduced, reopened, resolved] = await Promise.all(
    RELEASE_ISSUE_LISTS.map((list) => releaseIssuePageOf(list, release, neighbours, FIRST_PAGE)),
  )
  const deploys = await releaseDeployPageOf(release, currents, FIRST_PAGE)
  const newIssues = introduced?.issues ?? []
  const start = trendStartOf(now)
  const totals = stats.get(id)

  return {
    release,
    repository: target.repository,
    commitSha: target.sha,
    previousVersion: neighbours.previous?.version ?? null,
    commitStatus: requestCommitSync(release, target),
    stats: {
      events: totals?.events ?? 0,
      issues: totals?.issues ?? 0,
      users: totals?.users ?? 0,
      newIssues: introduced?.total ?? 0,
      openNewIssues: introduced?.open ?? 0,
      openNewErrors: introduced?.openErrors ?? 0,
      regressedIssues: reopened?.total ?? 0,
      openRegressedIssues: reopened?.open ?? 0,
      resolvedIssues: resolved?.total ?? 0,
      deploys: deploys.total,
    },
    environments: releaseEnvironmentsOf(
      release,
      [...eventCounts.keys()],
      newestDeploys,
      currents.byEnvironment,
    ).map((environment) => ({ ...environment, count: eventCounts.get(environment.name) ?? 0 })),
    histogram: (trends.get(id) ?? new Array<number>(TREND_DAYS).fill(0)).map((value, index) => ({
      bucket: new Date(start.getTime() + index * DAY_MS),
      count: value,
    })),
    newIssues,
    regressedIssues: reopened?.issues ?? [],
    resolvedIssues: resolved?.issues ?? [],
    deploys: deploys.deploys,
    cursors: {
      new: introduced?.nextCursor ?? null,
      regressed: reopened?.nextCursor ?? null,
      resolved: resolved?.nextCursor ?? null,
      deploys: deploys.nextCursor,
    },
    commits: await commitViewsOf(commits, target.repository, newIssues),
    isCommitsTruncated: commits.length >= MAX_RELEASE_COMMITS,
    compareUrl: compareUrlOf(target, base),
  }
}
