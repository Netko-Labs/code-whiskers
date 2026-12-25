import { describe, expect, test } from 'bun:test'
import type { WhiskersProjectKey } from '@/integrations/whiskers'
import { arrivalRing, keyRing, lastSignalAt, projectRing, setupStepRing } from './utils'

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
