import { describe, expect, test } from 'bun:test'
import { buildReviewContract } from '../loop'
import type { ReviewCoverage, UnreadReason } from '../render'
import type { Recomputed, RecomputeObstacle } from './types'
import { whatIsLeft } from './utils'

const WHOLE: ReviewCoverage = { reviewed: 1, total: 1, unread: [] }

const weighed = (
  open: ('high' | 'low')[],
  isMergeable = open.length === 0,
  coverage = WHOLE,
): Recomputed => ({
  state: 'updated',
  contract: buildReviewContract({
    ref: { owner: 'acme', repo: 'shop', prNumber: 41 },
    headSha: 'aaaaaaa1',
    round: 1,
    verdict: isMergeable ? 'mergeable' : 'needs_changes',
    fixed: [],
    withdrawn: [],
    coverage,
    remarks: [],
    findings: open.map((severity, at) => ({
      file: 'src/cart.ts',
      line: at + 1,
      severity,
      title: `Finding ${at}`,
      fingerprint: `wf_00000${at}`,
      sinceRound: 1,
      threadUrl: null,
    })),
  }),
})

describe('who dismissed a finding on GitHub reads', () => {
  test.each<[RecomputeObstacle, string]>([
    ['running', 'The review under way counts it.'],
    ['moved', 'The next review counts it.'],
    ['replaced', 'The next review counts it.'],
    ['closed', ''],
    ['unreachable', ''],
    ['no_review', ''],
  ])('while the verdict cannot follow (%s): "%s"', (state, said) => {
    expect(whatIsLeft({ state })).toBe(said)
  })

  test('what still blocks, and nothing that was not read to the end', () => {
    expect(whatIsLeft(weighed([]))).toBe('Nothing blocks this pull request.')
    expect(whatIsLeft(weighed(['low'], true))).toBe('Nothing blocks this pull request.')
    expect(whatIsLeft(weighed(['high']))).toBe('1 blocker still open.')
    expect(whatIsLeft(weighed(['high', 'low', 'high']))).toBe('2 blockers still open.')
    expect(whatIsLeft(weighed(['low'], false))).toBe('')
  })

  test('that part of the change is unread once no blocker is open, and what gets it read', () => {
    const missing = (reason: UnreadReason): ReviewCoverage => ({
      reviewed: 1,
      total: 2,
      unread: [{ file: 'src/big.ts', reason }],
    })
    expect(whatIsLeft(weighed([], false, missing('too_long')))).toBe(
      'No blocker is open, but part of the change was not read: a person has to read what is missing, then list it as not reviewed under [Repositories](https://studio.localhost/console/repositories) in CodeWhiskers and press Re-run on the check.',
    )
    expect(whatIsLeft(weighed(['low'], false, missing('failed')))).toBe(
      'No blocker is open, but part of the change was not read: push again or comment `@code-whiskers review` to get it read.',
    )
    expect(whatIsLeft(weighed(['high'], false, missing('failed')))).toBe('1 blocker still open.')
  })
})
