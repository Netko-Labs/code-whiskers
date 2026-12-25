import { describe, expect, test } from 'bun:test'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { EMPTY_SELECTION, issueAtHand, readUpTo, selectionReducer } from './selection'
import type { IssuePagesRead, SelectionState } from './types'

const ORDER = ['a', 'b', 'c', 'd', 'e']

function toggle(state: SelectionState, id: string, isRange = false) {
  return selectionReducer(state, { kind: 'toggle', id, isRange, order: ORDER })
}

describe('selectionReducer', () => {
  test('a click toggles one row and becomes the anchor', () => {
    const once = toggle(EMPTY_SELECTION, 'b')
    expect(once).toEqual({ ids: ['b'], anchor: 'b' })
    expect(toggle(once, 'b').ids).toEqual([])
  })

  test('shift-click selects the visible range from the anchor, either direction', () => {
    const down = toggle(toggle(EMPTY_SELECTION, 'b'), 'd', true)
    expect(down.ids.sort()).toEqual(['b', 'c', 'd'])
    const up = toggle(toggle(EMPTY_SELECTION, 'e'), 'c', true)
    expect(up.ids.sort()).toEqual(['c', 'd', 'e'])
  })

  test('shift-click with no anchor, or one that left the view, acts like a click', () => {
    expect(toggle(EMPTY_SELECTION, 'c', true)).toEqual({ ids: ['c'], anchor: 'c' })
    expect(toggle({ ids: [], anchor: 'gone' }, 'c', true)).toEqual({ ids: ['c'], anchor: 'c' })
  })

  test('select all, then select all again clears', () => {
    const all = selectionReducer({ ids: ['b'], anchor: 'b' }, { kind: 'all', ids: ORDER })
    expect(all.ids).toEqual(ORDER)
    expect(selectionReducer(all, { kind: 'all', ids: ORDER })).toEqual(EMPTY_SELECTION)
  })

  test('rows that leave the view leave the selection', () => {
    const state = { ids: ['a', 'c'], anchor: 'c' }
    expect(selectionReducer(state, { kind: 'keep', ids: ['a', 'b'] }).ids).toEqual(['a'])
    expect(selectionReducer(state, { kind: 'keep', ids: ORDER })).toBe(state)
  })

  test('the whole list replaces what was picked', () => {
    const state = selectionReducer({ ids: ['a'], anchor: 'a' }, { kind: 'set', ids: ['x', 'y'] })
    expect(state).toEqual({ ids: ['x', 'y'], anchor: null })
    expect(selectionReducer(state, { kind: 'clear' })).toEqual(EMPTY_SELECTION)
  })
})

describe('issueAtHand', () => {
  const linkOf = (id: string) => ({ getAttribute: () => id })
  const row = { querySelector: () => linkOf('focused') }
  /** An element inside a row, or the row itself: either finds the row, only the link finds itself. */
  const inRow = { closest: (selector: string) => (selector === '[role="listitem"]' ? row : null) }
  const pageOf = (activeElement: unknown, hovered: unknown = null) =>
    ({ activeElement, querySelector: () => hovered }) as unknown as Document

  test('the row that has the focus, also when that is the row and not its link', () => {
    expect(issueAtHand(pageOf(inRow, linkOf('hovered')))).toBe('focused')
  })

  test('without focus in the list, the row under the pointer, or none', () => {
    const outside = { closest: () => null }
    expect(issueAtHand(pageOf(outside, linkOf('hovered')))).toBe('hovered')
    expect(issueAtHand(pageOf(outside))).toBeNull()
  })
})

describe('readUpTo', () => {
  const PageSize = 2
  const issues = Array.from({ length: 6 }, (_, index) => ({ id: `${index}`, status: 'unresolved' }))

  /** An infinite query that has its first page, and may lose the worker at a later one. */
  const pagesOf = (failsAt = Number.POSITIVE_INFINITY) => {
    let read = 1
    const answer = async (): Promise<IssuePagesRead> => {
      const isError = read === failsAt
      if (!isError) read += 1
      const loaded = issues.slice(0, read * PageSize) as WhiskersIssue[]
      return {
        data: { pages: [{ issues: loaded }] },
        hasNextPage: loaded.length < issues.length,
        isError,
        fetchNextPage: answer,
      }
    }
    return { fetchNextPage: answer, pagesRead: () => read }
  }
  const Params = { status: 'unresolved', isRegressed: undefined } as const

  test('stops at the number that was asked for, and does not read the rest', async () => {
    const pages = pagesOf()
    expect(await readUpTo(pages, 3, Params)).toEqual({ ids: ['0', '1', '2'], isComplete: true })
    expect(pages.pagesRead()).toBe(2)
  })

  test('takes the whole of a shorter list, and says when it could not be read', async () => {
    expect((await readUpTo(pagesOf(), 100, Params)).ids).toHaveLength(6)
    expect(await readUpTo(pagesOf(2), 100, Params)).toMatchObject({ isComplete: false })
  })
})
