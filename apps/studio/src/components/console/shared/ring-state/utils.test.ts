import { describe, expect, test } from 'bun:test'
import type { WhiskersProjectKey, WhiskersReview } from '@/integrations/whiskers'
import { issueRow, itemOf, patternRow, pullRow, reviewRow } from '../console-fixtures'
import type { TriageStatus } from '../console-model'
import {
  alertRing,
  arrivalRing,
  deployRing,
  destinationRing,
  firingRing,
  issueRing,
  itemRing,
  keyRing,
  lastSignalAt,
  projectRing,
  releaseRing,
  reviewRing,
  setupStepRing,
  traceRing,
} from './utils'

describe('issueRing', () => {
  test('status outranks badges, a comeback outranks a first sighting', () => {
    expect(issueRing({ status: 'resolved', level: 'error', badges: [] }).state).toBe('closed')
    expect(issueRing({ status: 'archived', level: 'error', badges: ['new'] }).state).toBe('dashed')
    expect(
      issueRing({ status: 'unresolved', level: 'fatal', badges: ['new', 'regressed'] }),
    ).toEqual({ state: 'broken', tone: 'error', label: 'Regressed' })
  })

  test('back from the archive is a mark of its own; of two ways back the later one speaks', () => {
    const back = {
      status: 'unresolved',
      level: 'warning',
      badges: ['regressed', 'returned'],
    } as const
    const [earlier, later] = [new Date(2026, 9, 1), new Date(2026, 9, 3)]
    const ring = (regressedAt: Date, unarchivedAt: Date) =>
      issueRing({ ...back, badges: [...back.badges], regressedAt, unarchivedAt })
    expect(ring(earlier, later)).toEqual({
      state: 'open',
      tone: 'warning',
      label: 'Back from archive',
    })
    expect(ring(later, earlier).label).toBe('Regressed')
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

  test('a level without a color of its own looks like an info, whatever word it is', () => {
    const toneAt = (level: string) =>
      issueRing({ status: 'unresolved', level, badges: ['new'] }).tone
    expect(['debug', 'constructor'].map(toneAt)).toEqual(['info', 'info'])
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
  const pull = (patch: Partial<WhiskersReview> = {}) =>
    itemOf({ pulls: [pullRow({ latest: reviewRow(patch) })] })
  const status = (patch: Partial<TriageStatus>): TriageStatus => ({
    done: false,
    snoozedUntil: null,
    assigneeUserId: null,
    decidedAt: null,
    decidedBy: null,
    ...patch,
  })

  test('a snooze or a done decision outranks the source', () => {
    expect(itemRing(pull(), status({ snoozedUntil: new Date() }))).toMatchObject({
      state: 'dashed',
      label: 'Snoozed',
    })
    expect(itemRing(pull(), status({ done: true })).state).toBe('closed')
    expect(itemRing(pull({ loopVerdict: 'blocked' })).label).toBe('Blocked')
    expect(itemRing(pull({ status: 'failed', verdict: null })).state).toBe('broken')
  })

  test('an issue is done as the worker says it is: resolved or archived, not just "done"', () => {
    const resolved = itemOf({ held: [issueRow({ status: 'resolved' })] })
    expect(itemRing(resolved, status({ done: true })).label).toBe('Resolved')
  })

  test('a pull request being read again says so, whatever the last round said', () => {
    expect(itemRing(pull({ status: 'running', verdict: null }))).toMatchObject({
      state: 'running',
      label: 'Reviewing',
    })
  })

  test('a log pattern is degraded, never an outage', () => {
    const log = (hourly: number[]) => itemRing(itemOf({ patterns: [patternRow({ hourly })] }))
    expect(log([0, 3])).toMatchObject({ tone: 'warning', label: 'Logged this hour' })
    expect(log([3, 0])).toMatchObject({ tone: 'neutral', label: 'Quiet' })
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

  test('a rule with nobody to tell yet says what it waits for', () => {
    expect(alertRing({ state: 'waiting', destinationCount: 0 })).toEqual({
      ...alertRing({ state: 'muted' }),
      label: 'Waiting for a destination',
    })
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

describe('releaseRing', () => {
  const counts = { newIssues: 3, newErrors: 2, openNewIssues: 0, openNewErrors: 0 }

  test('something that came back in it outranks everything else, until it is resolved', () => {
    expect(releaseRing({ ...counts, openNewIssues: 1, openRegressedIssues: 1 })).toEqual({
      state: 'broken',
      tone: 'error',
      label: 'Brought issues back',
    })
    expect(releaseRing({ ...counts, openRegressedIssues: 0 }).state).toBe('closed')
  })

  test('open while something it brought is, red only while one of those is an error', () => {
    expect(releaseRing({ ...counts, openNewIssues: 2, openNewErrors: 1 })).toMatchObject({
      state: 'open',
      tone: 'error',
    })
    expect(releaseRing({ ...counts, openNewIssues: 1 })).toMatchObject({
      state: 'open',
      tone: 'warning',
    })
  })

  test('closed once nothing is left, and says whether it ever broke anything', () => {
    expect(releaseRing(counts)).toMatchObject({ state: 'closed', label: 'Nothing left open' })
    expect(releaseRing({ newIssues: 0 })).toMatchObject({ state: 'closed', label: 'Broke nothing' })
  })

  test('a version nothing runs any more keeps its state and loses its color', () => {
    const open = { ...counts, openNewIssues: 2, openNewErrors: 1 }
    const [live, replaced] = [[{ isCurrent: false }, { isCurrent: true }], [{ isCurrent: false }]]
    expect(releaseRing({ ...open, environments: live }).tone).toBe('error')
    expect(releaseRing({ ...open, environments: [] }).tone).toBe('error')
    expect(releaseRing({ ...open, environments: replaced })).toMatchObject({
      state: 'open',
      tone: 'neutral',
    })
    expect(
      releaseRing({ ...counts, openRegressedIssues: 1, environments: replaced }),
    ).toMatchObject({ state: 'broken', tone: 'neutral' })
  })

  test('a worker that does not count open issues leaves what is new open', () => {
    expect(releaseRing({ newIssues: 2, newErrors: 1 })).toMatchObject({
      state: 'open',
      tone: 'error',
    })
  })
})

test('a deploy is what runs there until the next one replaces it', () => {
  expect(deployRing({ isActive: true })).toMatchObject({ state: 'closed', label: 'Runs there now' })
  expect(deployRing({ isActive: false })).toMatchObject({
    state: 'dashed',
    label: 'Replaced since',
  })
})

describe('projectRing', () => {
  const now = new Date('2026-10-06T12:00:00Z')
  const key = (isEnabled: boolean) => ({ isEnabled }) as WhiskersProjectKey
  const silent = { keys: [key(true)], lastEventAt: null, lastLogAt: null, lastSpanAt: null }
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000)

  test('any of errors, logs or traces keeps a project receiving for a day', () => {
    const logging = { ...silent, lastEventAt: hoursAgo(90), lastLogAt: hoursAgo(2) }
    expect(projectRing(logging, now)).toMatchObject({ state: 'closed', label: 'Receiving' })
    expect(lastSignalAt(logging)).toEqual(hoursAgo(2))
    expect(projectRing({ ...silent, lastSpanAt: hoursAgo(23) }, now).label).toBe('Receiving')
  })

  test('then it is quiet, without alarm, and one that never sent anything says so', () => {
    expect(projectRing({ ...silent, lastSpanAt: hoursAgo(25) }, now)).toMatchObject({
      tone: 'neutral',
      label: 'Quiet',
    })
    expect(projectRing(silent, now)).toMatchObject({ state: 'dashed', label: 'Nothing received' })
    expect(lastSignalAt(silent)).toBeNull()
  })

  test('with every key disabled it is shut, however recently it sent something', () => {
    const shut = { ...silent, keys: [key(false)], lastEventAt: hoursAgo(1) }
    expect(projectRing(shut, now)).toMatchObject({ state: 'dashed', label: 'Every key disabled' })
  })
})

test('a key is in use or waiting for it, until it is shut off', () => {
  const lastUsedAt = new Date('2026-10-06T12:00:00Z')
  expect(keyRing({ isShut: false, lastUsedAt })).toMatchObject({ state: 'closed', tone: 'neutral' })
  expect(keyRing({ isShut: false, lastUsedAt: null }).state).toBe('open')
  expect(keyRing({ isShut: true, lastUsedAt }).state).toBe('dashed')
})

test('the wait for a first event turns until something lands, then closes for good', () => {
  expect(arrivalRing('checking').state).toBe('running')
  expect(arrivalRing('waiting').state).toBe('running')
  expect(arrivalRing('quiet').state).toBe('running')
  expect(arrivalRing('receiving')).toMatchObject({ state: 'closed', tone: 'resolved' })
  expect(arrivalRing('arrived')).toMatchObject({ state: 'closed', tone: 'resolved' })
  expect(arrivalRing('unreachable')).toMatchObject({ state: 'broken', tone: 'warning' })
})

test('a setup step nobody could check is not one to do', () => {
  expect(setupStepRing({ isKnown: true, isDone: true })).toMatchObject({ state: 'closed' })
  expect(setupStepRing({ isKnown: true, isDone: false })).toMatchObject({ state: 'open' })
  expect(setupStepRing({ isKnown: false, isDone: false })).toMatchObject({
    state: 'dashed',
    label: 'Not checked',
  })
})
