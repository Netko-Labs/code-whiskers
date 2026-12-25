import { describe, expect, test } from 'bun:test'
import type { LoopReadiness } from '@code-whiskers/studio-domain'
import { whyNot, whyReady } from './merge-reasons'

const readiness = (patch: Partial<LoopReadiness> = {}): LoopReadiness => ({
  head: 'abcdef1',
  isReady: true,
  isOpen: true,
  isCurrentHead: true,
  verdict: 'mergeable',
  ci: 'green',
  canReadStatuses: true,
  ...patch,
})

describe('whyNot', () => {
  test('names the checks and statuses that hold the merge', () => {
    expect(whyNot(readiness({ ci: 'failing', failingChecks: ['build', 'ci/legacy'] }))).toBe(
      'CI is failing: build, ci/legacy',
    )
    expect(whyNot(readiness({ ci: 'pending', pendingChecks: ['e2e'] }))).toBe(
      'CI is still running: e2e',
    )
  })

  test('CI that nobody can name yet is asked about again', () => {
    expect(whyNot(readiness({ ci: 'pending', pendingChecks: [] }))).toBe(
      'CI has not begun on this commit or is still running; ask again in a minute',
    )
  })

  test('a closed pull request and an open verdict come before CI', () => {
    expect(whyNot(readiness({ isOpen: false, ci: 'failing' }))).toContain('closed or a draft')
    expect(whyNot(readiness({ verdict: 'blocked', ci: 'failing' }))).toBe('the verdict is blocked')
  })

  test('a pull request that is merged, closed or a draft is called what it is', () => {
    const shut = (pullState: string) => whyNot(readiness({ isOpen: false, pullState }))
    expect(['merged', 'closed', 'draft'].map(shut)).toEqual([
      'the pull request is merged already',
      'the pull request is closed',
      'the pull request is a draft',
    ])
  })

  test('a verdict on half the change says which half nobody read', () => {
    const incomplete = { skipped: 2, total: 9, reason: 'no_answer', files: ['src/api.ts'] }
    expect(whyNot(readiness({ verdict: 'needs_changes', incomplete }))).toBe(
      'the verdict is needs_changes, and 2 of 9 sections could not be reviewed (src/api.ts)',
    )
  })

  test('something GitHub will not show us names the permission it takes', () => {
    expect(whyNot(readiness({ ci: 'unknown', canReadStatuses: false }))).toContain(
      '"Commit statuses: read"',
    )
  })
})

describe('whyReady', () => {
  test('CI that was only partly read is never plain green', () => {
    expect(whyReady(readiness(), true)).toBe(
      'mergeable, CI green, and this repository lets agents merge',
    )
    expect(whyReady(readiness({ canReadStatuses: false }), true)).toContain(
      'CI green by check runs alone (commit statuses could not be read',
    )
  })

  test('a commit without CI is not called green', () => {
    expect(whyReady(readiness({ ci: 'none' }), false)).toBe(
      'mergeable and no CI on this commit, but a person merges in this repository',
    )
  })
})
