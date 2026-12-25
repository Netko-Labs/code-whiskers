import { describe, expect, test } from 'bun:test'
import type { LoopProgress } from './types'
import { findingRing, loopRing, roundRing } from './utils'

const loop = (overrides: Partial<LoopProgress> = {}) =>
  loopRing({ standing: 'needs_changes', isDraft: false, toFix: 2, raised: 5, ...overrides })

describe('loopRing', () => {
  test('the arc is as long as what was dealt with, and nothing dealt with is an open ring', () => {
    expect(loop()).toEqual({
      state: 'progress',
      value: 0.6,
      tone: 'neutral',
      label: 'Needs changes',
    })
    expect(loop({ toFix: 5 }).state).toBe('open')
    expect(loop({ toFix: 0, raised: 0 }).state).toBe('open')
  })

  test('color starts where the loop stops looking after itself', () => {
    expect(loop().tone).toBe('neutral')
    expect(loop({ standing: 'needs_human' })).toMatchObject({
      state: 'progress',
      tone: 'warning',
      label: 'Needs a person',
    })
    expect(loop({ standing: 'blocked' })).toMatchObject({ tone: 'error', label: 'Blocked' })
    expect(loop({ standing: 'failed' })).toMatchObject({ state: 'broken', tone: 'warning' })
  })

  test('the ring closes when nothing holds the merge, but a draft is not called ready', () => {
    expect(loop({ standing: 'mergeable', toFix: 0 })).toEqual({
      state: 'closed',
      tone: 'resolved',
      label: 'Ready to merge',
    })
    expect(loop({ standing: 'mergeable', toFix: 0, isDraft: true })).toEqual({
      state: 'closed',
      tone: 'neutral',
      label: 'Nothing left to fix',
    })
  })

  test('what GitHub decided and what nobody read keep their own shape, whatever is left', () => {
    expect(loop({ standing: 'merged' })).toMatchObject({ state: 'closed', tone: 'neutral' })
    expect(loop({ standing: 'closed' }).state).toBe('dashed')
    expect(loop({ standing: 'unread' })).toMatchObject({ state: 'dashed', label: 'Not reviewed' })
    expect(loop({ standing: 'queued' })).toMatchObject({ state: 'progress', value: 0 })
    expect(loop({ standing: 'reading' }).state).toBe('running')
  })
})

describe('roundRing', () => {
  const round = { status: 'completed', verdict: 'request_changes' } as const

  test('says what the loop decided, not what GitHub calls the review', () => {
    expect(roundRing({ ...round, loopVerdict: 'needs_changes' }).label).toBe('Needs changes')
    expect(roundRing({ ...round, loopVerdict: 'needs_human' }).label).toBe('Needs a person')
    expect(roundRing({ ...round, verdict: 'comment', loopVerdict: 'mergeable' })).toMatchObject({
      state: 'closed',
      label: 'Ready to merge',
    })
  })

  test('the newest round wears the color of its pull request', () => {
    for (const loopVerdict of ['needs_changes', 'needs_human', 'blocked', 'mergeable'] as const) {
      expect(roundRing({ ...round, loopVerdict }).tone).toBe(loop({ standing: loopVerdict }).tone)
    }
  })

  test('a review from before the loop, or one that never finished, reads as it did', () => {
    expect(roundRing({ ...round, loopVerdict: null }).label).toBe('Changes requested')
    expect(roundRing({ status: 'failed', verdict: null, loopVerdict: 'blocked' }).state).toBe(
      'broken',
    )
  })

  test('a round behind the newest keeps its shape and loses its color', () => {
    expect(roundRing({ ...round, loopVerdict: 'blocked' }, true)).toEqual({
      state: 'open',
      tone: 'neutral',
      label: 'Blocked',
    })
  })
})

test('a finding is loud only while it is open', () => {
  expect(findingRing({ severity: 'critical', status: 'open' })).toEqual({
    state: 'open',
    tone: 'error',
    label: 'Open',
  })
  expect(findingRing({ severity: 'critical', status: 'fixed' })).toMatchObject({
    state: 'closed',
    tone: 'neutral',
  })
  expect(findingRing({ severity: 'high', status: 'answered' }).state).toBe('dashed')
  expect(findingRing({ severity: 'high', status: 'outdated' }).label).toBe('Not raised again')
})
