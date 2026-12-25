import { describe, expect, test } from 'bun:test'
import { issueRow, itemOf } from '../../../shared/console-fixtures'
import type { SelectionAnchor, SelectionRequest, TriageEntry } from '../types'
import { anchorOf, isSameAnchor, nextSelection, stepFrom } from './selection'

const entryOf = (id: string): TriageEntry => ({
  item: { ...itemOf({ waiting: [issueRow()] }), id },
  status: {
    done: false,
    snoozedUntil: null,
    assigneeUserId: null,
    decidedAt: null,
    decidedBy: null,
  },
})
const listOf = (...ids: string[]) => ids.map(entryOf)

const request = (
  entries: TriageEntry[],
  patch: Partial<SelectionRequest> = {},
): SelectionRequest => ({
  entries,
  view: 'inbox',
  requestedId: undefined,
  isSettled: true,
  follow: (entry) => ({ entry, isDealtWith: true }),
  ...patch,
})

const openedIn = (asked: SelectionRequest, anchor: SelectionAnchor | null = null) =>
  nextSelection(asked, anchor)?.item.id

/** What is open after it was looked at once. */
function anchored(asked: SelectionRequest): SelectionAnchor {
  const anchor = anchorOf(asked, nextSelection(asked, null))
  if (!anchor) throw new Error('nothing opened')
  return anchor
}

describe('what is open', () => {
  test('the first of the list, once every part of the list is here', () => {
    expect(openedIn(request(listOf('a', 'b')))).toBe('a')
    expect(openedIn(request(listOf('a', 'b'), { isSettled: false }))).toBeUndefined()
    expect(openedIn(request([]))).toBeUndefined()
  })

  test('what the address names, also before the rest has answered', () => {
    const asked = { requestedId: 'b', isSettled: false }
    expect(openedIn(request(listOf('a', 'b'), asked))).toBe('b')
    expect(openedIn(request(listOf('a'), asked))).toBeUndefined()
  })

  test('stays open when newer items arrive above it', () => {
    const anchor = anchored(request(listOf('a', 'b')))
    expect(openedIn(request(listOf('newest', 'a', 'b')), anchor)).toBe('a')
  })

  test('done with it, the one in its place opens; at the end, the one before', () => {
    const opened = { requestedId: 'b' }
    const anchor = anchored(request(listOf('a', 'b', 'c'), opened))
    expect(openedIn(request(listOf('a', 'c'), opened), anchor)).toBe('c')
    expect(openedIn(request(listOf('a'), opened), anchor)).toBe('a')
    expect(openedIn(request([], opened), anchor)).toBeUndefined()
  })

  test('one that leaves by itself stays with its reader, as it is now', () => {
    const calm: Partial<SelectionRequest> = {
      requestedId: 'b',
      follow: ({ item, status }) => ({
        entry: { item: { ...item, title: 'calm' }, status },
        isDealtWith: false,
      }),
    }
    const anchor = anchored(request(listOf('a', 'b', 'c'), calm))
    expect(nextSelection(request(listOf('a', 'c'), calm), anchor)?.item).toMatchObject({
      id: 'b',
      title: 'calm',
    })
    expect(openedIn(request([], calm), anchor)).toBe('b')
  })

  test('nobody asked for what opened by itself, so it makes way for an empty list', () => {
    const calm: Partial<SelectionRequest> = {
      follow: (entry) => ({ entry, isDealtWith: false }),
    }
    const anchor = anchored(request(listOf('a', 'b'), calm))
    expect(openedIn(request(listOf('b'), calm), anchor)).toBe('a')
    expect(openedIn(request([], calm), anchor)).toBeUndefined()
  })

  test('another tab or other words start from the top', () => {
    const anchor = anchored(request(listOf('a', 'b', 'c'), { requestedId: 'c' }))
    expect(openedIn(request(listOf('x', 'y'), { view: 'inbox|logs' }), anchor)).toBe('x')
  })

  test('an address of something that is not here opens nothing until it is cleared', () => {
    expect(openedIn(request(listOf('a'), { requestedId: 'gone' }))).toBeUndefined()
  })

  test('an anchor only changes when what it says does', () => {
    const anchor = anchored(request(listOf('a', 'b')))
    expect(isSameAnchor(anchor, { ...anchor })).toBe(true)
    expect(isSameAnchor(anchor, { ...anchor, index: 1 })).toBe(false)
    expect(isSameAnchor(anchor, { ...anchor, entry: entryOf('a') })).toBe(false)
    expect(isSameAnchor(anchor, null)).toBe(false)
  })

  test('one without a row leaves the anchor where its row was', () => {
    expect(anchorOf(request(listOf('a')), entryOf('gone'))).toBeNull()
    expect(anchorOf(request([]), undefined)).toBeNull()
  })
})

test('j and k stop at the ends, and start at the top when nothing is open', () => {
  const entries = listOf('a', 'b', 'c')
  const from = (id: string | undefined, step: number, place = 0) =>
    stepFrom(entries, { id, place }, step)
  expect(from('a', 1)).toBe('b')
  expect(from('c', 1)).toBe('c')
  expect(from('a', -1)).toBe('a')
  expect(from(undefined, 1)).toBe('a')
  expect(stepFrom([], { id: undefined, place: 0 }, 1)).toBeUndefined()
})

test('after one whose row is gone they go on from where it was', () => {
  const entries = listOf('a', 'c', 'd')
  const from = (place: number, step: number) => stepFrom(entries, { id: 'b', place }, step)
  expect([from(1, -1), from(1, 1)]).toEqual(['a', 'c'])
  expect([from(3, -1), from(3, 1)]).toEqual(['d', 'd'])
})
