import { describe, expect, test } from 'bun:test'
import type { PullRequestState, WhiskersReview } from '@/integrations/whiskers'
import { latestReviewPerOpenPullRequest, reviewToConsoleItem } from './items'
import { needsAttention } from './triage'

const standing = (state: PullRequestState): WhiskersReview['pullRequest'] => ({
  state,
  isDraft: false,
  closedAt: null,
  mergedAt: null,
})

const review = (prNumber: number, minute: number, extra: Partial<WhiskersReview> = {}) =>
  ({
    id: `r${prNumber}-${minute}`,
    owner: 'acme',
    repo: 'web',
    prNumber,
    headSha: `${minute}`.repeat(40),
    status: 'completed',
    verdict: 'request_changes',
    additions: null,
    deletions: null,
    findingCount: 2,
    createdAt: new Date(minute * 60_000),
    completedAt: new Date(minute * 60_000),
    pullRequest: standing('open'),
    ...extra,
  }) as WhiskersReview

const waiting = (reviews: WhiskersReview[]): string[] =>
  latestReviewPerOpenPullRequest(reviews)
    .map(reviewToConsoleItem)
    .filter(needsAttention)
    .map(({ handle, sourceId }) => `${handle} ${sourceId}`)

describe('what waits for a human', () => {
  test('is on an open pull request: one that merged or closed took its blockers with it', () => {
    const reviews = [
      review(1, 1, { pullRequest: standing('merged') }),
      review(2, 2, { pullRequest: standing('closed'), status: 'failed', verdict: null }),
      review(3, 3),
    ]
    expect(waiting(reviews)).toEqual(['#3 r3-3'])
  })

  test('stays when the worker does not say how the pull request stands', () => {
    const reviews = [review(1, 1, { pullRequest: undefined }), review(2, 2, { pullRequest: null })]
    expect(waiting(reviews)).toEqual(['#2 r2-2', '#1 r1-1'])
  })

  test('is not settled by a push nobody read', () => {
    const unread = review(1, 2, { status: 'superseded', verdict: null, findingCount: 0 })
    expect(waiting([unread, review(1, 1)])).toEqual(['#1 r1-1'])
    expect(latestReviewPerOpenPullRequest([unread])).toEqual([])
  })
})
