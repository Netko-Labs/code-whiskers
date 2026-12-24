import { describe, expect, test } from 'bun:test'
import { EMPTY_SELECTION, issueAtHand, selectionReducer } from './selection'
import type { SelectionState } from './types'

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
