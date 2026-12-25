import type { Repository } from '@/integrations/studio-api'
import type {
  WhiskersAnsweredFinding,
  WhiskersFinding,
  WhiskersPullRequest,
  WhiskersReview,
} from '@/integrations/whiskers'
import type { LoopFacts } from '../review-model'

export function review(
  id: string,
  minute: number,
  extra: Partial<WhiskersReview> = {},
): WhiskersReview {
  return {
    id,
    owner: 'Acme',
    repo: 'web',
    prNumber: 7,
    headSha: `${id}000000`,
    headRef: 'feature',
    title: 'Add checkout',
    author: 'ada',
    additions: 10,
    deletions: 2,
    status: 'completed',
    verdict: 'request_changes',
    loopVerdict: 'needs_changes',
    round: null,
    summary: 'Looks fine',
    model: 'm',
    diffScope: 'full',
    deltaFrom: null,
    inputTokens: null,
    outputTokens: null,
    reasoningTokens: null,
    createdAt: new Date(minute * 60_000),
    completedAt: new Date(minute * 60_000 + 30_000),
    findingCount: 0,
    findingsBySeverity: { critical: 0, high: 0, medium: 0, low: 0 },
    ...extra,
  }
}

export function finding(
  reviewId: string,
  title: string,
  extra: Partial<WhiskersFinding> = {},
): WhiskersFinding {
  return {
    id: `${reviewId}:${title}`,
    reviewId,
    file: 'src/pay.ts',
    line: 10,
    severity: 'high',
    category: 'bug',
    title,
    body: '',
    suggestion: null,
    createdAt: new Date(0),
    ...extra,
  }
}

/** The same after somebody answered it on GitHub, when its review was done. */
export function answered(
  raised: WhiskersFinding,
  answer: Partial<WhiskersAnsweredFinding['answer']> = {},
): WhiskersAnsweredFinding {
  return { ...raised, answer: { how: 'resolved', by: 'ada', ...answer } }
}

export function pull(extra: Partial<WhiskersPullRequest> = {}): WhiskersPullRequest {
  return {
    id: 'p1',
    owner: 'Acme',
    repo: 'web',
    number: 7,
    title: 'Add checkout',
    author: 'ada',
    baseRef: 'main',
    headRef: 'feature',
    headSha: null,
    state: 'open',
    isDraft: false,
    openedAt: new Date(0),
    updatedAt: new Date(0),
    closedAt: null,
    mergedAt: null,
    band: null,
    latest: null,
    settled: null,
    rounds: [],
    pushes: 1,
    ...extra,
  }
}

export function facts(extra: Partial<LoopFacts> = {}): LoopFacts {
  const settled = review('b1c2d3e', 1)
  return {
    standing: 'needs_changes',
    isDraft: false,
    toFix: 2,
    raised: 3,
    critical: 0,
    suggestions: 0,
    head: settled.headSha,
    base: 'main',
    review: settled,
    settled,
    round: 2,
    unread: [],
    ...extra,
  }
}

export function repository(extra: Partial<Repository> = {}): Repository {
  return {
    id: 1,
    installationId: 1,
    owner: 'Acme',
    name: 'web',
    isPrivate: false,
    isWatched: true,
    isAgentMergeAllowed: false,
    isDocsOnlySkipped: true,
    docsPaths: ['*.md', 'docs/**'],
    unreviewedPaths: [],
    language: null,
    defaultBranch: 'main',
    pushedAt: null,
    syncedAt: new Date(0),
    ...extra,
  }
}

/** What a review says that could not read these files, each with why. */
export const partial = (names: string) =>
  `Partial review — 1 of 4 sections could not be reviewed.\nNot read in full: ${names}.\nCounts cents.`
