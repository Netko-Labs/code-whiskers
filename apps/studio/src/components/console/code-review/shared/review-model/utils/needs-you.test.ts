import { describe, expect, test } from 'bun:test'
import type { WhiskersReview } from '@/integrations/whiskers'
import { pullRow, reviewRow } from '../../../../shared/console-fixtures'
import { needsYou } from './needs-you'

describe('needsYou', () => {
  test('the worker’s band decides', () => {
    expect(needsYou(pullRow({ band: 'needs_you' }))).toBe(true)
    expect(needsYou(pullRow({ band: 'in_loop' }))).toBe(false)
  })

  test('a worker without bands is read by the verdict: a person, a blocker, a failed review', () => {
    const isWaiting = (review: Partial<WhiskersReview>) =>
      needsYou(pullRow({ band: null, latest: reviewRow(review) }))
    expect(isWaiting({ loopVerdict: 'needs_human' })).toBe(true)
    expect(isWaiting({ loopVerdict: 'blocked' })).toBe(true)
    expect(isWaiting({ status: 'failed', verdict: null })).toBe(true)
    expect(isWaiting({ loopVerdict: 'needs_changes' })).toBe(false)
    expect(isWaiting({ verdict: 'approve' })).toBe(false)
  })

  test('one that merged or closed took its findings with it', () => {
    expect(needsYou(pullRow({ state: 'merged' }))).toBe(false)
    expect(needsYou(pullRow({ state: 'closed' }))).toBe(false)
  })
})
