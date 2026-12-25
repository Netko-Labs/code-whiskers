import { describe, expect, test } from 'bun:test'
import { buildReviewContract } from '../loop'
import type { Recomputed, RecomputeObstacle } from './types'
import { whatIsLeft } from './utils'

const weighed = (open: ('high' | 'low')[], isMergeable = open.length === 0): Recomputed => ({
  state: 'updated',
  contract: buildReviewContract({
    ref: { owner: 'acme', repo: 'shop', prNumber: 41 },
    headSha: 'aaaaaaa1',
    round: 1,
    verdict: isMergeable ? 'mergeable' : 'needs_changes',
    fixed: [],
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
})
