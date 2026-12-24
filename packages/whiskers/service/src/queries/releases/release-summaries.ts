import { commitTargetOf, pairKey } from '../../releases'
import { TREND_DAYS } from '../tracker/constants'
import {
  commitCountsOf,
  eventStatsOf,
  newestDeploysOf,
  newIssueCountsOf,
  regressionCountsOf,
  trendsOf,
} from './release-reads'
import type { DeploySummary, ReleaseCurrents, ReleaseSummary, ReleaseWithProject } from './types'
import { releaseEnvironmentsOf } from './utils'

/** Each release with what it brought, what came back in it, where it runs and what went into it. */
export async function releaseSummariesOf(
  rows: ReleaseWithProject[],
  currents: ReleaseCurrents,
): Promise<ReleaseSummary[]> {
  if (rows.length === 0) return []
  const keys = rows.map(({ release }) => ({
    projectId: release.projectId,
    version: release.version,
  }))
  const ids = rows.map(({ release }) => release.id)
  const projects = [...new Set(keys.map((key) => key.projectId))]
  const versions = [...new Set(keys.map((key) => key.version))]
  const [stats, trends, newIssues, regressions, deploys, commitCounts] = await Promise.all([
    eventStatsOf(keys),
    trendsOf(keys, new Date()),
    newIssueCountsOf(projects, versions),
    regressionCountsOf(projects, versions),
    newestDeploysOf(ids),
    commitCountsOf(ids),
  ])

  const deploysByRelease = new Map<string, DeploySummary[]>()
  for (const deploy of deploys) {
    const known = deploysByRelease.get(deploy.releaseId) ?? []
    deploysByRelease.set(deploy.releaseId, [...known, deploy])
  }

  return rows.map(({ release, projectRepository }) => {
    const key = pairKey(release.projectId, release.version)
    const releaseStats = stats.get(key)
    const introduced = newIssues.get(key)
    const reopened = regressions.get(key)
    const releaseDeploys = deploysByRelease.get(release.id) ?? []
    const target = commitTargetOf(release, projectRepository)
    return {
      id: release.id,
      projectId: release.projectId,
      release: release.version,
      environment: releaseStats?.environment ?? releaseDeploys[0]?.environment ?? null,
      environments: releaseEnvironmentsOf(
        release,
        releaseStats?.environments ?? [],
        releaseDeploys,
        currents.byEnvironment,
      ),
      firstSeen: release.firstSeen,
      lastSeen: release.lastSeen,
      events: releaseStats?.events ?? 0,
      issues: releaseStats?.issues ?? 0,
      newIssues: introduced?.total ?? 0,
      newErrors: introduced?.errors ?? 0,
      openNewIssues: introduced?.open ?? 0,
      openNewErrors: introduced?.openErrors ?? 0,
      regressedIssues: reopened?.total ?? 0,
      openRegressedIssues: reopened?.open ?? 0,
      trend: trends.get(key) ?? new Array<number>(TREND_DAYS).fill(0),
      commitCount: commitCounts.get(release.id) ?? 0,
      lastDeploy: releaseDeploys[0] ?? null,
      repository: target.repository,
      commitSha: target.sha,
    }
  })
}
