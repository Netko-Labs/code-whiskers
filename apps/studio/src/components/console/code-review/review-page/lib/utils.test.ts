import { describe, expect, test } from 'bun:test'
import type { WhiskersFinding, WhiskersReview } from '@/integrations/whiskers'
import {
  olderReviewNotice,
  reachableFilter,
  reviewPageData,
  suggestionBlock,
  timelineLabel,
  tokensLabel,
} from './utils'

function push(id: string, minute: number, extra: Partial<WhiskersReview> = {}): WhiskersReview {
  return {
    id,
    owner: 'acme',
    repo: 'web',
    prNumber: 4,
    headSha: `${id}aaaaaaa`,
    headRef: 'fix',
    title: 'Fix it',
    author: 'ada',
    additions: 1,
    deletions: 1,
    status: 'completed',
    verdict: 'request_changes',
    summary: 'ok',
    model: 'm',
    diffScope: 'full',
    deltaFrom: null,
    inputTokens: null,
    outputTokens: null,
    reasoningTokens: null,
    createdAt: new Date(minute * 60_000),
    completedAt: new Date(minute * 60_000 + 1),
    findingCount: 1,
    findingsBySeverity: { critical: 0, high: 1, medium: 0, low: 0 },
    ...extra,
  }
}

function finding(reviewId: string, title: string): WhiskersFinding {
  return {
    id: `${reviewId}-${title}`,
    reviewId,
    file: 'a.ts',
    line: 3,
    severity: 'high',
    category: 'bug',
    title,
    body: '',
    suggestion: null,
    createdAt: new Date(0),
  }
}

describe('reviewPageData', () => {
  const thread = {
    pushes: [push('c', 3, { status: 'running', completedAt: null }), push('b', 2), push('a', 1)],
    findings: [finding('a', 'Retry loop races'), finding('b', 'Refund total unchecked')],
  }

  test('a running push reads as of the last finished one', () => {
    const data = reviewPageData(thread, 'c', () => false)
    expect(data?.basis?.id).toBe('b')
    expect(data?.latest.id).toBe('c')
    expect(data?.findings.map((entry) => entry.status)).toEqual(['open', 'resolved'])
    expect(data?.timeline.map((entry) => entry.newCount)).toEqual([0, 1, 1])
  })

  test('a push nobody read shows what the last one that was read found', () => {
    const dropped = push('d', 4, { status: 'superseded', verdict: null })
    const data = reviewPageData(
      { ...thread, pushes: [dropped, ...thread.pushes] },
      'd',
      () => false,
    )
    expect(data?.basis?.id).toBe('b')
    expect(data && timelineLabel(data.timeline, data.total)).toBe('2 reviewed, newest first')
  })

  test('what a push raised again is not new because nobody read the push in between', () => {
    const pushes = [push('c', 3), push('b', 2, { status: 'superseded' }), push('a', 1)]
    const findings = [finding('a', 'Retry loop races'), finding('c', 'Retry loop races')]
    const data = reviewPageData({ pushes, findings }, 'c', () => false)
    expect(data?.timeline.map((entry) => entry.newCount)).toEqual([0, 0, 1])
  })

  test('a thread longer than the page says how much of it is here', () => {
    const data = reviewPageData({ ...thread, total: 140 }, 'c', () => false)
    expect(data && timelineLabel(data.timeline, data.total)).toBe('The newest 3 of 140')
  })

  test('an unknown id has no page', () => {
    expect(reviewPageData(thread, 'zzz', () => false)).toBeNull()
  })
})

describe('reachableFilter', () => {
  const thread = {
    pushes: [push('b', 2), push('a', 1)],
    findings: [finding('a', 'Retry loop races'), finding('b', 'Refund total unchecked')],
  }
  const findingsOf = (isDismissed: (finding: WhiskersFinding) => boolean) =>
    reviewPageData(thread, 'b', isDismissed)?.findings ?? []

  test('a finding that is brought back takes the reader with it, not to an empty tab', () => {
    const dismissed = { status: 'dismissed', severity: 'high' } as const
    expect(
      reachableFilter(
        findingsOf(({ reviewId }) => reviewId === 'b'),
        dismissed,
      ),
    ).toEqual(dismissed)
    expect(
      reachableFilter(
        findingsOf(() => false),
        dismissed,
      ),
    ).toEqual({ status: 'open', severity: 'all' })
  })

  test('a severity nothing has any more stops filtering, on the same tab', () => {
    const resolved = { status: 'resolved', severity: 'low' } as const
    expect(
      reachableFilter(
        findingsOf(() => false),
        resolved,
      ),
    ).toEqual({ status: 'resolved', severity: 'all' })
    expect(reachableFilter([], { status: 'open', severity: 'high' })).toEqual({
      status: 'open',
      severity: 'all',
    })
  })
})

test('another review of the same commit is not called an older push', () => {
  const newest = push('c', 3)
  const interrupted = push('b', 2, { headSha: newest.headSha, status: 'superseded' })
  expect(olderReviewNotice(interrupted, newest)).toEqual({
    reading: 'Reading an earlier review of',
    newest: 'Newest review',
    newestSha: null,
  })
  expect(olderReviewNotice(push('a', 1), newest)).toMatchObject({
    reading: 'Reading an older push,',
    newestSha: 'caaaaaa',
  })
  expect(olderReviewNotice(newest, newest)).toBeNull()
})

describe('suggestionBlock', () => {
  test('fences are stripped; one line of prose stays prose', () => {
    expect(suggestionBlock('```ts\nconst a = 1\n```')).toEqual({
      code: 'const a = 1',
      isBlock: true,
    })
    expect(suggestionBlock('Use integer cents.')).toEqual({
      code: 'Use integer cents.',
      isBlock: false,
    })
  })

  test('tokens read only when metered', () => {
    expect(tokensLabel(null, null)).toBeNull()
    expect(tokensLabel(1200, 30)).toBe('1,200 in · 30 out')
  })
})
