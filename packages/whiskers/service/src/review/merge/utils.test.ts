import { describe, expect, test } from 'bun:test'
import { blockedReason, historyOf, pickMergeMethod } from './utils'

const ALL = { merge: true, squash: true, rebase: true }
const NO_HISTORY = { merges: 0, squashes: 0 }

function pull(patch: Partial<Parameters<typeof blockedReason>[0]> = {}) {
  return {
    state: 'open',
    isDraft: false,
    mergeable: true,
    mergeableState: 'clean',
    headSha: 'abc1234def',
    ...patch,
  }
}

describe('historyOf', () => {
  test('two parents is a merge commit; a (#N) subject on one parent is a squash', () => {
    expect(
      historyOf([
        { parents: [1, 2], message: 'Merge pull request #4 from acme/x' },
        { parents: [1], message: '✨ feat: thing (#5)\n\nbody' },
        { parents: [1], message: 'chore: direct commit' },
      ]),
    ).toEqual({ merges: 1, squashes: 1 })
  })
})

describe('pickMergeMethod', () => {
  test('one allowed method is the answer, whatever the history', () => {
    expect(
      pickMergeMethod({
        repoAllows: { merge: true, squash: false, rebase: false },
        rulesetAllows: null,
        history: { merges: 0, squashes: 9 },
      }),
    ).toEqual({ method: 'merge' })
  })

  test('a ruleset narrows what the repository settings allow', () => {
    expect(
      pickMergeMethod({ repoAllows: ALL, rulesetAllows: ['squash'], history: NO_HISTORY }),
    ).toEqual({ method: 'squash' })
  })

  test('several allowed: the history settles it', () => {
    expect(
      pickMergeMethod({
        repoAllows: ALL,
        rulesetAllows: null,
        history: { merges: 1, squashes: 7 },
      }),
    ).toEqual({ method: 'squash' })
    expect(
      pickMergeMethod({
        repoAllows: ALL,
        rulesetAllows: null,
        history: { merges: 6, squashes: 2 },
      }),
    ).toEqual({ method: 'merge' })
  })

  test('what the history shows is not chosen where it is not allowed any more', () => {
    for (const [method, history] of [
      ['merge', { merges: 9, squashes: 0 }],
      ['squash', { merges: 0, squashes: 9 }],
    ] as const) {
      const repoAllows = { ...ALL, [method]: false }
      const choice = pickMergeMethod({ repoAllows, rulesetAllows: null, history })
      expect('error' in choice && choice.error).toContain('pass method')
    }
  })

  test('the caller chooses among allowed methods, never outside them', () => {
    expect(
      pickMergeMethod({
        repoAllows: ALL,
        rulesetAllows: null,
        requested: 'rebase',
        history: NO_HISTORY,
      }),
    ).toEqual({ method: 'rebase' })
    const refused = pickMergeMethod({
      repoAllows: { merge: true, squash: false, rebase: false },
      rulesetAllows: null,
      requested: 'squash',
      history: NO_HISTORY,
    })
    expect(refused).toEqual({
      error: 'this repository does not allow squash; it allows merge',
    })
  })

  test('an unsettled choice asks for a method instead of guessing', () => {
    const choice = pickMergeMethod({ repoAllows: ALL, rulesetAllows: null, history: NO_HISTORY })
    expect('error' in choice && choice.error).toContain('pass method')
  })

  test('settings GitHub did not disclose count as allowed; GitHub still decides', () => {
    expect(
      pickMergeMethod({
        repoAllows: { merge: undefined, squash: false, rebase: false },
        rulesetAllows: null,
        history: NO_HISTORY,
      }),
    ).toEqual({ method: 'merge' })
  })
})

describe('blockedReason', () => {
  test('clean, has_hooks and unstable merge now', () => {
    expect(blockedReason(pull())).toBeNull()
    expect(blockedReason(pull({ mergeableState: 'has_hooks' }))).toBeNull()
    expect(blockedReason(pull({ mergeableState: 'unstable' }))).toBeNull()
  })

  test('a ruleset or required review that blocks is reported, never bypassed', () => {
    expect(blockedReason(pull({ mergeableState: 'blocked' }))).toContain('will not be bypassed')
  })

  test('a push after the review, a draft, a conflict or an unknown state stop it', () => {
    expect(blockedReason(pull(), 'fff0000')).toContain('newer commit')
    expect(blockedReason(pull(), 'abc1234')).toBeNull()
    expect(blockedReason(pull({ isDraft: true }))).toContain('draft')
    expect(blockedReason(pull({ mergeable: false, mergeableState: 'dirty' }))).toContain(
      'conflicts',
    )
    expect(blockedReason(pull({ mergeable: null }))).toContain('call again')
    expect(blockedReason(pull({ state: 'closed' }))).toContain('not open')
  })
})
