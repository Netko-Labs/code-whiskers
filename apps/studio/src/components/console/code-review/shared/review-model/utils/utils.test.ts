import { describe, expect, test } from 'bun:test'
import type { WhiskersFinding, WhiskersReview } from '@/integrations/whiskers'
import {
  blockerCount,
  findingsAsOf,
  groupByFile,
  isSameFinding,
  newFindingCount,
  pullRequestVerdict,
  pushCoverage,
  summarizePullRequests,
  summaryLines,
} from '.'

function review(id: string, minute: number, extra: Partial<WhiskersReview> = {}): WhiskersReview {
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

function finding(reviewId: string, title: string, extra: Partial<WhiskersFinding> = {}) {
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
  } satisfies WhiskersFinding
}

const never = () => false

describe('summarizePullRequests', () => {
  test('one row per pull request, verdict from the newest push, counts from the newest done', () => {
    const counts = { critical: 1, high: 0, medium: 2, low: 0 }
    const rows = summarizePullRequests([
      review('a', 1, { findingsBySeverity: counts, findingCount: 3 }),
      review('b', 2, { status: 'running', verdict: null, completedAt: null }),
      review('c', 3, { repo: 'api', prNumber: 1, verdict: 'approve' }),
    ])
    expect(rows.map((row) => row.key)).toEqual(['acme/api#1', 'acme/web#7'])
    const web = rows[1]
    expect(web?.verdict).toBe('running')
    expect(web?.counts).toEqual(counts)
    expect(web?.pushes).toBe(2)
    expect(rows[0]?.verdict).toBe('approved')
  })

  test('a commit that was read twice is one push', () => {
    const { headSha } = review('a', 1)
    const [row] = summarizePullRequests([
      review('a', 1),
      review('b', 2, { headSha }),
      review('c', 3),
    ])
    expect(row?.pushes).toBe(2)
  })

  test('a done review without a verdict reads as a comment', () => {
    expect(pullRequestVerdict(review('a', 1, { verdict: null }))).toBe('commented')
    expect(pullRequestVerdict(review('a', 1, { status: 'failed' }))).toBe('failed')
  })

  test('a push that waits, or that nobody read, says so instead of passing for a comment', () => {
    const push = { verdict: null, completedAt: null }
    expect(pullRequestVerdict(review('a', 1, { ...push, status: 'pending' }))).toBe('queued')
    expect(pullRequestVerdict(review('a', 1, { ...push, status: 'superseded' }))).toBe('superseded')
  })

  test('a pull request takes its blockers with it when it merges, but keeps its findings', () => {
    const findingsBySeverity = { critical: 1, high: 1, medium: 0, low: 0 }
    const [merged, open] = summarizePullRequests([
      review('a', 1, { findingsBySeverity }),
      review('b', 2, {
        prNumber: 8,
        findingsBySeverity,
        pullRequest: { state: 'merged', isDraft: false, closedAt: null, mergedAt: new Date(0) },
      }),
    ])
    expect(merged).toMatchObject({ prNumber: 8, state: 'merged', counts: findingsBySeverity })
    expect([merged, open].map((row) => row && blockerCount(row))).toEqual([0, 2])
  })
})

describe('isSameFinding', () => {
  test('rewordings in the same file match, other files do not', () => {
    const a = finding('a', 'Float arithmetic on money amounts')
    expect(isSameFinding(a, finding('b', 'Money amounts use float arithmetic'))).toBe(true)
    expect(isSameFinding(a, finding('b', 'Float arithmetic on money', { file: 'x.ts' }))).toBe(
      false,
    )
    expect(isSameFinding(a, finding('b', 'Missing null check'))).toBe(false)
  })

  test('the id the worker gave decides, whatever the two are called', () => {
    const a = finding('a', 'Unchecked refund total', { fingerprint: 'wf_1' })
    const reworded = { file: 'src/refund.ts', fingerprint: 'wf_1' }
    expect(isSameFinding(a, finding('b', 'Refund can exceed the order', reworded))).toBe(true)
    expect(isSameFinding(a, finding('b', a.title, { fingerprint: 'wf_2' }))).toBe(false)
    expect(isSameFinding(a, finding('b', a.title))).toBe(true)
  })
})

describe('findingsAsOf', () => {
  test('a full read resolves what it dropped; a delta leaves it outdated', () => {
    const pushes = [
      review('c', 3, { diffScope: 'delta', deltaFrom: 'b000000' }),
      review('b', 2),
      review('a', 1),
    ]
    const findings = [
      finding('a', 'Race in retry loop'),
      finding('b', 'Unchecked refund total'),
      finding('c', 'Leaks the session token', { file: 'src/auth.ts' }),
    ]
    const asOfC = findingsAsOf(pushes, findings, pushes[0] as WhiskersReview, never)
    const status = Object.fromEntries(asOfC.map((entry) => [entry.finding.title, entry.status]))
    expect(status).toEqual({
      'Leaks the session token': 'open',
      'Unchecked refund total': 'outdated',
      'Race in retry loop': 'resolved',
    })
  })

  test('a blocker the next push lacks was fixed or answered, also when that push read a delta', () => {
    const delta = { diffScope: 'delta' } as const
    const pushes = [review('c', 3, delta), review('b', 2, delta), review('a', 1)]
    const findings = [
      finding('a', 'The first item is free', { fingerprint: 'wf_1' }),
      finding('a', 'The tax replaces the total', { fingerprint: 'wf_2', severity: 'medium' }),
    ]
    const entries = findingsAsOf(pushes, findings, pushes[0] as WhiskersReview, never)
    expect(entries.map(({ status, settledBy }) => [status, settledBy?.id])).toEqual([
      ['resolved', 'b'],
      ['outdated', 'b'],
    ])
  })

  test('a re-reported finding stays open once; dismissals win', () => {
    const pushes = [review('b', 2), review('a', 1)]
    const findings = [
      finding('a', 'Unchecked refund total'),
      finding('b', 'Refund total unchecked'),
    ]
    const entries = findingsAsOf(pushes, findings, pushes[0] as WhiskersReview, (f) =>
      f.title.startsWith('Refund'),
    )
    expect(entries).toHaveLength(1)
    expect(entries[0]?.status).toBe('dismissed')
  })

  test('a partial full read vouches for nothing', () => {
    const pushes = [
      review('b', 2, { summary: 'Partial review — 2 of 9 sections could not be reviewed.\nok' }),
      review('a', 1),
    ]
    const entries = findingsAsOf(pushes, [finding('a', 'Old')], pushes[0] as WhiskersReview, never)
    expect(entries[0]?.status).toBe('outdated')
  })
})

describe('push helpers', () => {
  test('new findings are the ones the previous push did not raise', () => {
    const findings = [
      finding('a', 'Unchecked refund'),
      finding('b', 'Refund unchecked'),
      finding('b', 'New one'),
    ]
    expect(newFindingCount(review('b', 2), review('a', 1), findings)).toBe(1)
    expect(newFindingCount(review('a', 1), undefined, findings)).toBe(1)
  })

  test('partial coverage and summary bullets', () => {
    const summary = 'Partial review — 2 of 9 sections could not be reviewed.\n- one\n• two'
    expect(pushCoverage(summary)).toEqual({ skipped: 2, total: 9, isOnlyTooLong: false })
    expect(pushCoverage('fine')).toBeNull()
    expect(summaryLines(summary)).toEqual(['one', 'two'])
  })

  test('files ordered by their worst finding', () => {
    const groups = groupByFile([
      {
        finding: finding('a', 'x', { file: 'b.ts', severity: 'low' }),
        status: 'open',
        reportedBy: review('a', 1),
        settledBy: null,
      },
      {
        finding: finding('a', 'y', { file: 'a.ts', severity: 'critical' }),
        status: 'open',
        reportedBy: review('a', 1),
        settledBy: null,
      },
    ])
    expect(groups.map((group) => group.file)).toEqual(['a.ts', 'b.ts'])
  })
})
