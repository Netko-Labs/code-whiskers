import { describe, expect, test } from 'bun:test'
import type { SetupSources } from './types'
import { isAlerting, setupProgressOf, setupStepsOf } from './utils'

const DONE: SetupSources = {
  organizations: 1,
  repositories: 6,
  stores: ['review', 'project', 'event', 'log_line', 'span'].map((table) => ({ table, rows: 3 })),
  destinations: 1,
  rules: 2,
  notes: 1,
  installUrl: 'https://github.com/apps/example/installations/new',
}

const progress = (patch: SetupSources) => setupProgressOf(setupStepsOf({ ...DONE, ...patch }))

describe('setup progress', () => {
  test('counts what is there and names the next few that are not', () => {
    expect(progress({})).toMatchObject({ done: 9, total: 9, percent: 100, next: [] })
    const open = progress({ destinations: 0, rules: 0, notes: 0 })
    expect(open).toMatchObject({ done: 6, percent: 67, isKnown: true })
    expect(open.next.map((step) => step.step)).toEqual([
      'Add an alert destination',
      'Arm an alert rule',
      'Teach Whiskers one thing',
    ])
  })

  test('a source that did not answer is not a step to do', () => {
    const unknown = progress({ rules: undefined })
    expect(unknown).toMatchObject({ done: 8, next: [], isKnown: false })
    expect(progress({ stores: undefined }).next).toEqual([])
  })

  test('logs or traces: either one counts', () => {
    const only = progress({ stores: [{ table: 'span', rows: 1 }] })
    expect(only.next.map((step) => step.step)).not.toContain('Send logs or traces')
  })
})

test('an alert rule counts once it would reach someone, not once it exists', () => {
  expect(isAlerting({ state: 'muted', destinationCount: 1 })).toBe(false)
  expect(isAlerting({ state: 'armed', destinationCount: 0 })).toBe(false)
  expect(isAlerting({ state: 'armed', destinationCount: 1 })).toBe(true)
  expect(isAlerting({ state: 'firing', destinationCount: 1 })).toBe(true)
})
