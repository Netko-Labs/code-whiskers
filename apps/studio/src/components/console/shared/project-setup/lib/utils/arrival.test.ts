import { describe, expect, test } from 'bun:test'
import { TEST_EVENT_TITLE } from '../constants'
import type { Signal } from '../types'
import { appErrorOf, arrivalOf, arrivalWords, eventSignalOf, telemetrySignalOf } from './arrival'

const NOW = new Date('2026-10-06T12:00:00Z')
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)
const event = (id: string, at: Date, title = 'TypeError: x is undefined'): Signal => ({
  kind: 'event',
  at,
  issue: { id, title },
})
const stateOf = (reading: Partial<Parameters<typeof arrivalOf>[0]>) =>
  arrivalOf(
    { latest: undefined, first: undefined, heard: undefined, isFailing: false, ...reading },
    NOW,
  ).state

describe('arrivalOf', () => {
  test('no answer yet is not the same as nothing there', () => {
    expect(stateOf({})).toBe('checking')
    expect(stateOf({ latest: null, first: null })).toBe('checking')
    expect(stateOf({ latest: null, first: null, heard: null })).toBe('waiting')
  })

  test('the first event ever arrives, even from a machine whose clock is behind', () => {
    expect(stateOf({ first: null, latest: event('a', minutesAgo(0)) })).toBe('arrived')
    expect(stateOf({ first: null, latest: event('a', minutesAgo(3_000)) })).toBe('arrived')
  })

  test('what was there before the page opened is no arrival, only a sign of life', () => {
    const recent = event('a', minutesAgo(9))
    const old = event('a', minutesAgo(3 * 24 * 60))
    expect(stateOf({ first: recent, latest: recent, heard: recent })).toBe('receiving')
    expect(stateOf({ first: old, latest: old, heard: old })).toBe('quiet')
  })

  test('a test event from an earlier visit is no sign of the app', () => {
    const tested = event('t', minutesAgo(9), TEST_EVENT_TITLE)
    const reading = { first: tested, latest: tested, isFailing: false }
    expect(arrivalOf({ ...reading, heard: null }, NOW)).toEqual({
      state: 'waiting',
      signal: tested,
    })
    const app = event('a', minutesAgo(3 * 24 * 60))
    expect(arrivalOf({ ...reading, heard: app }, NOW)).toEqual({ state: 'quiet', signal: app })
  })

  test('an app whose issues were all deleted was still heard', () => {
    const heard = event('a', minutesAgo(9))
    expect(stateOf({ first: null, latest: null, heard })).toBe('receiving')
  })

  test('the same issue seen again, or another one, arrives', () => {
    const old = event('a', minutesAgo(9))
    expect(stateOf({ first: old, latest: event('a', minutesAgo(0)) })).toBe('arrived')
    expect(stateOf({ first: old, latest: event('b', minutesAgo(0)) })).toBe('arrived')
  })

  test('deleting the newest issue uncovers an older one, which did not just arrive', () => {
    const first = event('b', minutesAgo(9))
    const uncovered = event('a', minutesAgo(30))
    expect(stateOf({ first, latest: uncovered, heard: first })).toBe('receiving')
  })

  test('a failing read says so, unless something already landed', () => {
    const landed = event('a', minutesAgo(0))
    expect(stateOf({ isFailing: true })).toBe('unreachable')
    expect(stateOf({ first: null, latest: null, isFailing: true })).toBe('unreachable')
    expect(stateOf({ first: null, latest: landed, isFailing: true })).toBe('arrived')
  })
})

test('the newest of the last log and the last span speaks for telemetry', () => {
  const lastLogAt = minutesAgo(9)
  const lastSpanAt = minutesAgo(2)
  expect(telemetrySignalOf({ lastLogAt, lastSpanAt })).toEqual({ kind: 'trace', at: lastSpanAt })
  expect(telemetrySignalOf({ lastLogAt, lastSpanAt: null })).toEqual({ kind: 'log', at: lastLogAt })
  expect(telemetrySignalOf({ lastLogAt: null, lastSpanAt: null })).toBeNull()
  expect(eventSignalOf(null)).toBeNull()
  expect(appErrorOf({ lastEventAt: null })).toBeNull()
  expect(appErrorOf({ lastEventAt: lastLogAt })).toEqual({ kind: 'event', at: lastLogAt })
})

describe('arrivalWords', () => {
  const said = (state: Parameters<typeof arrivalWords>[0]['state'], signal: Signal | null) =>
    arrivalWords({ state, signal }, false, NOW)

  test('an error that landed is named by its title', () => {
    expect(said('arrived', event('a', NOW)).title).toBe('TypeError: x is undefined')
  })

  test('a test event that landed does not pass for a test of the alerts', () => {
    const { title, note } = said('arrived', event('a', NOW, TEST_EVENT_TITLE))
    expect(title).toBe('The test event landed')
    expect(note).toContain('proves the way in.')
    expect(note).toContain('rules for production stay quiet about it')
  })

  test('no answer blames nobody: who is silent stands over the page', () => {
    expect(said('unreachable', null)).toEqual({ title: 'No answer', note: 'Still trying.' })
  })

  test('a wait says for what, and when the last one came', () => {
    expect(said('waiting', null).title).toBe('Waiting for the first event')
    expect(said('waiting', event('t', minutesAgo(9), TEST_EVENT_TITLE)).title).toBe(
      'Waiting for the app',
    )
    expect(said('quiet', event('a', minutesAgo(3 * 24 * 60)))).toEqual({
      title: 'Waiting for a new event',
      note: 'The last one came 3d ago.',
    })
    expect(said('receiving', event('a', minutesAgo(9))).note).toBe('The last event came 9m ago.')
    const trace: Signal = { kind: 'trace', at: minutesAgo(2) }
    expect(arrivalWords({ state: 'waiting', signal: null }, true, NOW).title).toBe(
      'Waiting for the first log or trace',
    )
    expect(arrivalWords({ state: 'arrived', signal: trace }, true, NOW).title).toBe(
      'A trace landed',
    )
  })
})
