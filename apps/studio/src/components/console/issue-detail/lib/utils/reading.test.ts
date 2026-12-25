import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { askedEventOf, eventNameOf, isOnlyEvent, readStatusOf, storedNote } from './reading'
import { eventWith } from './test-fixtures'

describe('readStatusOf', () => {
  const down = new ResponseError('whiskers is down', 502)

  test('gone, unanswered and on its way are three things', () => {
    expect(readStatusOf({ data: undefined, error: null })).toBe('pending')
    expect(readStatusOf({ data: undefined, error: null }, true)).toBe('missing')
    expect(readStatusOf({ data: undefined, error: down })).toBe('failed')
  })

  test('a refresh that failed leaves what was read on screen', () => {
    expect(readStatusOf({ data: {}, error: down })).toBe('ready')
    expect(readStatusOf({ data: {}, error: null }, true)).toBe('ready')
  })
})

test('once the newest has loaded it is asked for by its own id, like any other event', () => {
  expect(askedEventOf(null, null)).toEqual({ askedId: 'latest', isLatestAsked: true })
  expect(askedEventOf(null, 'newest')).toEqual({ askedId: 'newest', isLatestAsked: false })
  expect(askedEventOf('older', 'newest')).toEqual({ askedId: 'older', isLatestAsked: false })
})

test('an event is named by where it stands among the others', () => {
  const name = (prevId: string | null, nextId: string | null, seen = 3) =>
    eventNameOf(eventWith({ prevId, nextId }), seen)
  expect(name('a', null)).toBe('Latest event')
  expect(name(null, 'b')).toBe('Oldest event')
  expect(name('a', 'b')).toBe('Event')
  expect(name(null, null, 1)).toBe('The only event')
  expect(eventNameOf(undefined, 3)).toBe('Event')
})

test('the last event left of many that expired does not pass for the only one', () => {
  expect(eventNameOf(eventWith(), 1_204)).toBe('Latest event')
})

test('there is somewhere to go from every event but the only one', () => {
  expect(isOnlyEvent(eventWith(), 1)).toBe(true)
  expect(isOnlyEvent(undefined, 1)).toBe(true)
  expect(isOnlyEvent(eventWith(), 1_204)).toBe(false)
  expect(isOnlyEvent(eventWith({ nextId: 'just arrived' }), 1)).toBe(false)
})

test('expired events are told apart from the ones that can still be opened', () => {
  expect(storedNote(31, 31)).toBe('31 events')
  expect(storedNote(264, 1_204)).toBe('264 events stored, of 1,204 seen')
})
