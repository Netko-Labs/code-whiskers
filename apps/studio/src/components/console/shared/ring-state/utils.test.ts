import { describe, expect, test } from 'bun:test'
import type { ConsoleItem, TriageStatus } from '../console-model'
import {
  alertRing,
  destinationRing,
  firingRing,
  issueRing,
  itemRing,
  reviewRing,
  traceRing,
} from './utils'

const review = (overrides: Partial<ConsoleItem>) =>
  ({ kind: 'review', badge: 'REVIEW', severity: 'critical', ...overrides }) as ConsoleItem

describe('issueRing', () => {
  test('status outranks badges, a comeback outranks a first sighting', () => {
    expect(issueRing({ status: 'resolved', level: 'error', badges: [] }).state).toBe('closed')
    expect(issueRing({ status: 'archived', level: 'error', badges: ['new'] }).state).toBe('dashed')
    expect(
      issueRing({ status: 'unresolved', level: 'fatal', badges: ['new', 'regressed'] }),
    ).toEqual({ state: 'broken', tone: 'error', label: 'Regressed' })
  })

  test('new fills the centre, the level picks the color', () => {
    expect(issueRing({ status: 'unresolved', level: 'warning', badges: ['new'] })).toEqual({
      state: 'open',
      tone: 'warning',
      isNew: true,
      label: 'New',
    })
    expect(issueRing({ status: 'unresolved', level: 'info', badges: ['new'] }).tone).toBe('info')
  })

  test('an open issue everyone knows is grey, whatever its level; a spike is loud again', () => {
    expect(issueRing({ status: 'unresolved', level: 'fatal', badges: [] })).toEqual({
      state: 'open',
      tone: 'neutral',
      label: 'Open',
    })
    const spike = issueRing({ status: 'unresolved', level: 'error', badges: ['spiking'] })
    expect(spike).toMatchObject({ tone: 'error', isNew: false, label: 'Spiking' })
  })
})

describe('reviewRing', () => {
  test('a run in flight turns, a failed one breaks, an approval closes', () => {
    expect(reviewRing({ status: 'running', verdict: null }).state).toBe('running')
    expect(reviewRing({ status: 'failed', verdict: null }).state).toBe('broken')
    expect(reviewRing({ status: 'completed', verdict: 'approve' }).state).toBe('closed')
    expect(reviewRing({ status: 'completed', verdict: 'request_changes' }).tone).toBe('error')
  })

  test('waiting in the queue and never read are not "Reviewing"', () => {
    expect(reviewRing({ status: 'pending', verdict: null })).toMatchObject({
      state: 'progress',
      value: 0,
      label: 'Queued',
    })
    expect(reviewRing({ status: 'superseded', verdict: null })).toMatchObject({
      state: 'dashed',
      tone: 'neutral',
      label: 'Not reviewed',
    })
  })
})

describe('traceRing', () => {
  test('a failed request is louder than one that got past a failure', () => {
    expect(traceRing({ isRootFailed: true, errors: 2 })).toMatchObject({
      state: 'broken',
      tone: 'error',
    })
    expect(traceRing({ isRootFailed: false, errors: 1 })).toMatchObject({
      state: 'broken',
      tone: 'warning',
    })
    expect(traceRing({ isRootFailed: false, errors: 0 }).state).toBe('closed')
  })
})

describe('itemRing', () => {
  test('a snooze or a done decision outranks the source', () => {
    const snoozed = { snoozedUntil: new Date(), done: false } as TriageStatus
    expect(itemRing(review({}), snoozed).state).toBe('dashed')
    expect(itemRing(review({}), { snoozedUntil: null, done: true } as TriageStatus).state).toBe(
      'closed',
    )
    expect(itemRing(review({})).label).toBe('Changes requested')
    expect(itemRing(review({ badge: 'FAILED' })).state).toBe('broken')
  })

  test('a review still being read says so, not "Commented"', () => {
    const reading = itemRing(review({ checks: 'running', severity: 'info' }))
    expect(reading).toMatchObject({ state: 'running', label: 'Reviewing' })
    expect(itemRing(review({ checks: 'completed', severity: 'warning' })).label).toBe('Commented')
  })

  test('a log pattern is degraded, never an outage', () => {
    const log = (severity: ConsoleItem['severity']) =>
      itemRing({ kind: 'log', severity } as ConsoleItem)
    expect(log('critical')).toMatchObject({ tone: 'warning', label: 'Active' })
    expect(log('warning')).toMatchObject({ tone: 'neutral', label: 'Quiet' })
  })

  test('only a firing rule is loud', () => {
    expect(alertRing({ state: 'firing' }).tone).toBe('error')
    expect(alertRing({ state: 'armed' }).tone).toBe('neutral')
    expect(alertRing({ state: 'muted' }).state).toBe('dashed')
  })
})

describe('alertRing', () => {
  test('an armed rule nobody would hear is broken; a muted one is only put away', () => {
    expect(alertRing({ state: 'armed', destinationCount: 0 })).toEqual({
      state: 'broken',
      tone: 'warning',
      label: 'No destination',
    })
    expect(alertRing({ state: 'armed', destinationCount: 2 }).label).toBe('Armed')
    expect(alertRing({ state: 'muted', destinationCount: 0 }).label).toBe('Muted')
    expect(alertRing({ state: 'firing', destinationCount: 0 }).label).toBe('Firing')
  })

  test('a rule muted only for want of a destination says what it waits for', () => {
    expect(alertRing({ state: 'muted', isWaiting: true })).toEqual({
      ...alertRing({ state: 'muted' }),
      label: 'Waiting for a destination',
    })
    expect(alertRing({ state: 'armed', isWaiting: true }).label).toBe('Armed')
  })
})

describe('firingRing', () => {
  const to = (isDelivered: boolean) => ({ isDelivered })

  test('on its way outranks how the last attempt went', () => {
    expect(firingRing({ status: 'undelivered', isSending: true }).state).toBe('running')
    expect(firingRing({ status: 'failed', isSending: false }).state).toBe('broken')
  })

  test('reaching one of three is a third of the way round', () => {
    const ring = firingRing({ status: 'partial', deliveries: [to(true), to(false), to(false)] })
    expect(ring.state).toBe('progress')
    expect(ring.value).toBeCloseTo(1 / 3)
  })
})

test('a destination is judged by its last answer, not by having worked once', () => {
  const lastDeliveredAt = new Date()
  expect(destinationRing({ lastError: 'answered 503', lastDeliveredAt }).label).toBe('Failing')
  expect(destinationRing({ lastError: null, lastDeliveredAt }).label).toBe('Working')
  expect(destinationRing({ lastError: null, lastDeliveredAt: null }).state).toBe('open')
})
