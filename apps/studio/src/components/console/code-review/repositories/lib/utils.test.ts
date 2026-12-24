import { describe, expect, test } from 'bun:test'
import type { Repository } from '@/integrations/studio-api'
import type { PullRequestState, WhiskersReview } from '@/integrations/whiskers'
import { groupByOwner, isOnTab, repositoryRows } from './utils'

function repo(id: number, owner: string, name: string, isWatched = true): Repository {
  return {
    id,
    installationId: 1,
    owner,
    name,
    isPrivate: false,
    isWatched,
    isAgentMergeAllowed: false,
    isDocsOnlySkipped: true,
    docsPaths: ['*.md', 'docs/**'],
    language: 'TypeScript',
    defaultBranch: 'main',
    pushedAt: null,
    syncedAt: new Date(0),
  }
}

function review(prNumber: number, high: number, state: PullRequestState): WhiskersReview {
  const at = new Date(prNumber * 60_000)
  return {
    id: `r${prNumber}`,
    owner: 'Acme',
    repo: 'web',
    prNumber,
    headSha: `s${prNumber}`,
    headRef: null,
    title: null,
    author: null,
    additions: null,
    deletions: null,
    status: 'completed',
    verdict: high ? 'request_changes' : 'approve',
    summary: null,
    model: null,
    diffScope: 'full',
    deltaFrom: null,
    inputTokens: null,
    outputTokens: null,
    reasoningTokens: null,
    createdAt: at,
    completedAt: at,
    findingCount: high,
    findingsBySeverity: { critical: 0, high, medium: 0, low: 0 },
    pullRequest: { state, isDraft: false, closedAt: null, mergedAt: null },
  }
}

describe('repositoryRows', () => {
  test('blockers count what holds an open pull request, however long ago it was reviewed', () => {
    const reviews = [review(1, 2, 'open'), review(2, 5, 'merged'), review(3, 7, 'closed')]
    const [web] = repositoryRows([repo(1, 'acme', 'web')], reviews)
    expect(web?.reviews).toBe(3)
    expect(web?.pullRequests).toBe(3)
    expect(web?.openBlockers).toBe(2)
    expect(web?.lastPullRequest?.prNumber).toBe(3)
  })

  test('watched repositories lead their owner group', () => {
    const rows = repositoryRows(
      [repo(1, 'b', 'one', false), repo(2, 'b', 'two'), repo(3, 'a', 'three')],
      [],
    )
    const groups = groupByOwner(rows)
    expect(groups.map((group) => group.owner)).toEqual(['a', 'b'])
    expect(groups[1]?.rows.map((row) => row.repository.name)).toEqual(['two', 'one'])
    expect(rows.filter((row) => isOnTab(row, 'paused'))).toHaveLength(1)
  })
})
