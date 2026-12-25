import { visibleIssues } from '../../shared/issue-lifecycle'
import { ISSUE_ID_ATTRIBUTE } from './constants'
import type { IssuePagesRead, LoadedIssues, SelectionAction, SelectionState } from './types'

export const EMPTY_SELECTION: SelectionState = { ids: [], anchor: null }

function rangeOf(order: string[], from: string, to: string): string[] {
  const start = order.indexOf(from)
  const end = order.indexOf(to)
  if (start === -1 || end === -1) return [to]
  return order.slice(Math.min(start, end), Math.max(start, end) + 1)
}

/** Click toggles one row; shift-click selects every row between the last click and this one. */
export function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState {
  if (action.kind === 'clear') return state.ids.length === 0 ? state : EMPTY_SELECTION
  if (action.kind === 'set') return { ids: [...action.ids], anchor: null }
  if (action.kind === 'all') {
    const picked = new Set(state.ids)
    const isAll = action.ids.length > 0 && action.ids.every((id) => picked.has(id))
    return isAll ? EMPTY_SELECTION : { ids: [...action.ids], anchor: null }
  }
  if (action.kind === 'keep') {
    const present = new Set(action.ids)
    const kept = state.ids.filter((id) => present.has(id))
    return kept.length === state.ids.length ? state : { ...state, ids: kept }
  }
  const { id, isRange, order } = action
  if (isRange && state.anchor) {
    const range = rangeOf(order, state.anchor, id)
    return { ids: [...new Set([...state.ids, ...range])], anchor: id }
  }
  const ids = state.ids.includes(id)
    ? state.ids.filter((other) => other !== id)
    : [...state.ids, id]
  return { ids, anchor: id }
}

/**
 * The issue of the row the keyboard is on, else of the one under the pointer. Focus is on the row
 * itself, not on its link, once the row that had it was resolved away.
 */
export function issueAtHand(page: Pick<Document, 'activeElement' | 'querySelector'>) {
  const link = `[${ISSUE_ID_ATTRIBUTE}]`
  const row =
    page.activeElement?.closest('[role="listitem"]')?.querySelector(link) ??
    page.querySelector(`${link}:hover`)
  return row?.getAttribute(ISSUE_ID_ATTRIBUTE) ?? null
}

/** Reads on until `count` rows can be shown, the list ends or a page fails. */
export async function readUpTo(
  pages: Pick<IssuePagesRead, 'fetchNextPage'>,
  count: number,
  params: Parameters<typeof visibleIssues>[1],
): Promise<LoadedIssues> {
  let read = await pages.fetchNextPage()
  const shown = () => visibleIssues(read.data?.pages.flatMap(({ issues }) => issues) ?? [], params)
  while (read.hasNextPage && !read.isError && shown().length < count) {
    read = await read.fetchNextPage()
  }
  const ids = shown().map(({ id }) => id)
  return { ids: ids.slice(0, count), isComplete: !read.isError }
}
