import { describe, expect, test } from 'bun:test'
import { issueRow, itemOf } from '../../../shared/console-fixtures'
import type { SelectionAnchor, SelectionRequest, TriageEntry } from '../types'
import {
  anchorLeft,
  anchorOf,
  entryToOpen,
  isSameAnchor,
  nextSelection,
  refusedEntry,
  stepFrom,
  wasOpenHere,
} from './selection'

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
  notHere: 'Not opened',
  follow: (entry) => ({ entry, isDealtWith: true }),
  ...patch,
})

const openedIn = (asked: SelectionRequest, anchor: SelectionAnchor | null = null) =>
  nextSelection(asked, anchor)?.item.id

/** What is open after it was looked at once. */
function anchored(asked: SelectionRequest): SelectionAnchor {
  return anchoredAfter(null, asked)
}

/** The same for a list that showed something else before. */
function anchoredAfter(before: SelectionAnchor | null, asked: SelectionRequest): SelectionAnchor {
  const anchor = anchorOf(asked, nextSelection(asked, before), before)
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

  test('it is told from what was open here, whose row left', () => {
    const asked = { requestedId: 'b' }
    const anchor = anchored(request(listOf('a', 'b', 'c'), asked))
    const next = anchored(request(listOf('a', 'c'), { requestedId: 'c' }))
    expect(wasOpenHere(asked, anchor)).toBe(true)
    expect(wasOpenHere({ requestedId: 'c' }, { ...next, requestedId: 'b' })).toBe(true)
    expect(wasOpenHere({ requestedId: 'sent' }, anchor)).toBe(false)
    expect(wasOpenHere({ requestedId: 'sent' }, null)).toBe(false)
  })

  test('an anchor only changes when what it says does', () => {
    const anchor = anchored(request(listOf('a', 'b')))
    expect(isSameAnchor(anchor, { ...anchor })).toBe(true)
    expect(isSameAnchor(anchor, { ...anchor, index: 1 })).toBe(false)
    expect(isSameAnchor(anchor, { ...anchor, entry: entryOf('a') })).toBe(false)
    expect(isSameAnchor(anchor, null)).toBe(false)
  })

  test('one without a row leaves the anchor where its row was', () => {
    expect(anchorOf(request(listOf('a')), entryOf('gone'), null)).toBeNull()
    expect(anchorOf(request([]), undefined, null)).toBeNull()
  })
})

describe('back from the page of what was open', () => {
  const before = listOf('a', 'b', 'c', 'd')
  const left = {
    anchor: anchored(request(before, { requestedId: 'c' })),
    order: before.map(({ item }) => item.id),
  }
  const openedAfter = (entries: TriageEntry[], patch: Partial<SelectionRequest> = {}) => {
    const asked = request(entries, { requestedId: 'c', ...patch })
    return openedIn(asked, anchorLeft(left, asked))
  }

  test('dealt with there, what took its place opens, not the top of the list', () => {
    expect(openedAfter(listOf('a', 'b', 'd'))).toBe('d')
    expect(openedAfter(listOf('a', 'b'))).toBe('b')
  })

  test('whatever arrived above it meanwhile moves nobody', () => {
    expect(openedAfter(listOf('newest', 'newer', 'a', 'b', 'd'))).toBe('d')
  })

  test('one nobody dealt with is still what is open', () => {
    expect(openedAfter(before)).toBe('c')
    const follow: SelectionRequest['follow'] = (entry) => ({ entry, isDealtWith: false })
    expect(openedAfter(listOf('a', 'b', 'd'), { follow })).toBe('c')
  })

  test('only there is it asked of one whose list was left', () => {
    const follow: SelectionRequest['follow'] = (entry, isBack) => ({ entry, isDealtWith: isBack })
    const rest = listOf('a', 'b', 'd')
    expect(openedAfter(rest, { follow })).toBe('d')
    expect(openedIn(request(rest, { requestedId: 'c', follow }), left.anchor)).toBe('c')
  })

  test('another list, or another address, has nothing to go on from', () => {
    expect(openedAfter(listOf('a', 'b', 'd'), { view: 'snoozed' })).toBeUndefined()
    expect(openedAfter(listOf('a', 'b', 'd'), { requestedId: undefined })).toBe('a')
    expect(anchorLeft(null, request(before))).toBeNull()
  })
})

describe('a decision that was refused', () => {
  const all = listOf('a', 'b', 'c')
  const without = listOf('a', 'c')
  const opened = anchored(request(all, { requestedId: 'b' }))
  const next = anchoredAfter(opened, request(without, { requestedId: 'b' }))
  const followed = anchoredAfter(next, request(without, { requestedId: 'c' }))
  const leadsTo = (anchor: SelectionAnchor, isRefused = true) =>
    refusedEntry(all, anchor, () => isRefused)?.item.id

  test('leads back from what opened in its place', () => {
    expect(next.entry.item.id).toBe('c')
    expect(leadsTo(next)).toBe('b')
    expect(leadsTo(followed)).toBe('b')
    expect(leadsTo(followed, false)).toBeUndefined()
    const implicit = anchored(request(all))
    expect(leadsTo(anchoredAfter(implicit, request(listOf('b', 'c'))))).toBe('a')
  })

  test('also when it is back before the address has gone on, which is on its way by then', () => {
    const back = anchoredAfter(next, request(all, { requestedId: 'b' }))
    expect(back.entry.item.id).toBe('b')
    expect(leadsTo(back)).toBe('b')
  })

  test('leaves a reader alone who picked another one, or looks at another list', () => {
    const elsewhere: Partial<SelectionRequest>[] = [
      { requestedId: 'a' },
      { requestedId: undefined },
      { requestedId: 'c', view: 'inbox|logs' },
    ]
    for (const asked of elsewhere) {
      expect(anchoredAfter(followed, request(without, asked)).decidedId).toBeNull()
    }
    const back = request(without, { requestedId: 'c' })
    expect(anchorLeft({ anchor: followed, order: ['a', 'c'] }, back)?.decidedId).toBeNull()
  })

  test('is forgotten by none of the next ones, one after the other', () => {
    const third = anchoredAfter(followed, request(listOf('a'), { requestedId: 'c' }))
    expect(third.entry.item.id).toBe('a')
    expect(leadsTo(third)).toBe('c')
  })

  test('nothing was decided about what the reader only turned away from', () => {
    expect(anchoredAfter(opened, request(all, { requestedId: 'c' })).decidedId).toBeNull()
  })
})

test('enter opens the row with the focus, else what is open, also when a teammate took its row', () => {
  const entries = listOf('a', 'b')
  expect(entryToOpen({ entries, selected: entryOf('a') }, 'b')).toEqual(entryOf('b'))
  expect(entryToOpen({ entries, selected: entryOf('taken') }, undefined)).toEqual(entryOf('taken'))
  expect(entryToOpen({ entries, selected: undefined }, undefined)).toBeUndefined()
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
