import { describe, expect, test } from 'bun:test'
import type { LoopReadiness } from '@code-whiskers/studio-domain'
import type { MergeVerdict } from './types'
import { mergeRefusal, renderDigest } from './utils'

const REVIEW = {
  pr: 'acme/shop#41',
  head: 'abcdef1234567890',
  round: 2,
  verdict: 'needs_changes',
  blockers: [
    {
      id: 'wf_7c1e',
      file: 'src/a.ts',
      line: 12,
      severity: 'high',
      title: 'The token leaks into logs\nmore detail the digest drops',
      done_when: 'the logger redacts it and a test proves it',
      evidence: 'src/a.ts:12 logs the header',
      thread: 'https://github.com/acme/shop/pull/41#discussion_r1',
    },
  ],
  suggestions: [
    {
      id: 'wf_0a2b',
      file: 'README.md',
      line: null,
      severity: 'low',
      title: 'Name the new flag',
      done_when: 'n/a',
    },
  ],
}

describe('renderDigest', () => {
  test('a header line, then one line per blocker and per suggestion', () => {
    expect(renderDigest(REVIEW)).toBe(
      [
        'needs_changes · round 2 · abcdef1 · 1 blocker · 1 suggestion',
        '',
        'Blockers:',
        '- src/a.ts:12 · high · The token leaks into logs · done when the logger redacts it and a test proves it · id wf_7c1e',
        '',
        'Suggestions:',
        '- README.md · low · Name the new flag · id wf_0a2b',
      ].join('\n'),
    )
  })

  test('a clean review is one line', () => {
    expect(renderDigest({ ...REVIEW, verdict: 'mergeable', blockers: [], suggestions: [] })).toBe(
      'mergeable · round 2 · abcdef1 · 0 blockers · 0 suggestions',
    )
  })
})

const READY: LoopReadiness = {
  head: 'abcdef1',
  isReady: true,
  isOpen: true,
  verdict: 'mergeable',
  ci: 'green',
  isCurrentHead: true,
}

function verdict(patch: Partial<MergeVerdict>): MergeVerdict {
  return {
    pr: 'acme/shop#41',
    readiness: READY,
    isAgentMergeAllowed: true,
    mayMerge: true,
    reason: 'mergeable',
    ...patch,
  }
}

describe('mergeRefusal', () => {
  test('mergeable where agents may merge goes ahead', () => {
    expect(mergeRefusal(verdict({}), false)).toBeNull()
  })

  test('a human merges where agents may not, auto or not', () => {
    expect(mergeRefusal(verdict({ isAgentMergeAllowed: false }), true)).toBe(
      'a human merges in this repository',
    )
  })

  test('not ready: refused with the reason, unless auto-merge may wait for it', () => {
    const waiting = verdict({
      mayMerge: false,
      reason: 'the latest push has not been reviewed yet',
      readiness: { ...READY, isReady: false, isCurrentHead: false },
    })
    expect(mergeRefusal(waiting, false)).toBe('the latest push has not been reviewed yet')
    expect(mergeRefusal(waiting, true)).toBeNull()
    expect(mergeRefusal(verdict({ mayMerge: false, readiness: null }), true)).toBeNull()
  })

  test('auto-merge never starts once the review handed the PR to a human', () => {
    const handed = verdict({
      mayMerge: false,
      readiness: { ...READY, isReady: false, verdict: 'needs_human' },
    })
    expect(mergeRefusal(handed, true)).toBe('the review handed this pull request to a human')
  })

  test('auto-merge does not start over red CI: GitHub waits for the required checks only', () => {
    const readiness: LoopReadiness = {
      ...READY,
      isReady: false,
      isCurrentHead: false,
      ci: 'failing',
      failingChecks: ['e2e'],
    }
    const red = verdict({ mayMerge: false, reason: 'the newest push is being reviewed', readiness })
    expect(mergeRefusal(red, true)).toBe('CI is failing: e2e')
    const running = { ...red, readiness: { ...readiness, ci: 'pending' as const } }
    expect(mergeRefusal(running, true)).toBeNull()
  })
})
