import { describe, expect, test } from 'bun:test'
import { facts, review } from '../../review-fixtures'
import { isStepOffered, rerunNote, reviewSince, reviewSteps, stepsBeside } from './utils'

describe('the step to take next', () => {
  const steps = (extra: Parameters<typeof facts>[0], isPaused = false) =>
    reviewSteps(facts(extra), isPaused)

  test('is the one filled button: merge it, read it again or decide', () => {
    expect(steps({ standing: 'mergeable', toFix: 0 }).github).toEqual({
      label: 'Merge on GitHub',
      isPrimary: true,
    })
    expect(steps({ standing: 'failed' })).toMatchObject({
      rerun: { label: 'Run again', isPrimary: true },
      github: { label: 'Open on GitHub', isPrimary: false },
    })
    expect(steps({ standing: 'needs_human' })).toMatchObject({
      rerun: { isPrimary: false },
      github: { isPrimary: true },
    })
    expect(steps({}).rerun?.isPrimary).toBe(false)
  })

  test('a draft is not offered for merging', () => {
    const draft = steps({ standing: 'mergeable', toFix: 0, isDraft: true })
    expect(draft.github).toEqual({ label: 'Open on GitHub', isPrimary: false })
  })

  test('nothing is run where the worker would refuse or is at it', () => {
    for (const standing of ['merged', 'closed', 'queued', 'reading'] as const) {
      expect(steps({ standing }).rerun).toBeNull()
    }
    expect(steps({ standing: 'failed' }, true).rerun).toBeNull()
  })

  test('what was never read is run for the first time', () => {
    const unread = { standing: 'unread', settled: null } as const
    expect(steps({ ...unread, review: null }).rerun).toEqual({
      label: 'Run review',
      isPrimary: true,
    })
    const failed = review('a', 1, { status: 'failed' })
    expect(steps({ ...unread, review: failed }).rerun?.label).toBe('Run again')
  })

  test('reviews that are off are offered back only while a push still matters', () => {
    expect(steps({}, true).isResumeOffered).toBe(true)
    expect(steps({}).isResumeOffered).toBe(false)
    expect(steps({ standing: 'merged' }, true).isResumeOffered).toBe(false)
    expect(steps({ standing: 'mergeable', toFix: 0 }, true).isResumeOffered).toBe(false)
  })

  test('what a review failed over leads to where that is set, any other failure nowhere', () => {
    const after = (summary: string) =>
      steps({ standing: 'failed', review: review('a', 1, { status: 'failed', summary }) }).remedy
    expect(after('add OPENAI_API_KEY in the AI reviewer settings')?.link).toMatchObject({
      path: '/console/settings/general',
      hash: 'ai-reviewer',
    })
    expect(after('set GITHUB_APP_ID on the worker')?.link).toMatchObject({ kind: 'external' })
    expect(after('GitHub did not answer in time')).toBeNull()
    expect(steps({}).remedy).toBeNull()
  })
})

test('beside a list only what the sentence asks for is offered, and never as the filled button', () => {
  const beside = (extra: Parameters<typeof facts>[0], isPaused = false) =>
    stepsBeside(reviewSteps(facts(extra), isPaused))
  expect(beside({ standing: 'failed' }).rerun).toEqual({ label: 'Run again', isPrimary: false })
  expect(beside({ standing: 'needs_human' }).rerun).toBeNull()
  expect(isStepOffered(beside({ standing: 'needs_human' }))).toBe(false)
  expect(isStepOffered(beside({ standing: 'needs_human' }, true))).toBe(true)
})

test('asking for another review tells the page what the worker said came of it', () => {
  const message = 'abc1234 is waiting for its turn.'
  expect(rerunNote({ state: 'started', message })).toEqual({ text: message, isRefused: false })
  expect(rerunNote({ state: 'started' })).toMatchObject({ text: 'Whiskers reads it again.' })
  const silent = 'GitHub is not answering, so nothing was started.'
  expect(rerunNote({ state: 'unreachable', message: silent })).toEqual({
    text: silent,
    isRefused: true,
  })
})

test('the page moves on to the review that was asked for once that is there', () => {
  const failed = review('a1111111', 1, { status: 'failed' })
  const asked = review('b2222222', 2, { status: 'pending', completedAt: null })
  expect(reviewSince(failed, { pushes: [asked, failed] })).toBe('b2222222')
  expect(reviewSince(failed, { pushes: [failed] })).toBeNull()
  expect(reviewSince(failed, undefined)).toBeNull()
})
