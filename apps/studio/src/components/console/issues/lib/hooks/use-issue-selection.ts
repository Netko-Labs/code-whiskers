import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { usePageKeydown } from '../../../shared/page-keys'
import { ISSUE_ID_ATTRIBUTE } from '../constants'
import { EMPTY_SELECTION, selectionReducer } from '../selection'
import type { IssueSelection } from '../types'

/** The row the keyboard is on, else the one under the pointer. */
function rowAtHand(): string | null {
  const row =
    document.activeElement?.closest(`[${ISSUE_ID_ATTRIBUTE}]`) ??
    document.querySelector(`[${ISSUE_ID_ATTRIBUTE}]:hover`)
  return row?.getAttribute(ISSUE_ID_ATTRIBUTE) ?? null
}

/**
 * x picks the row at hand, shift+x everything up to it, escape lets go. Rows that leave the view
 * (resolved, filtered out) leave the selection with them.
 */
export function useIssueSelection(rows: WhiskersIssue[]): IssueSelection {
  const [state, dispatch] = useReducer(selectionReducer, EMPTY_SELECTION)
  const [isPicking, setPicking] = useState(false)
  const order = useMemo(() => rows.map((row) => row.id), [rows])

  useEffect(() => dispatch({ kind: 'keep', ids: order }), [order])

  const clear = useCallback(() => {
    setPicking(false)
    dispatch({ kind: 'clear' })
  }, [])

  usePageKeydown(
    useCallback(
      (event) => {
        if (event.key === 'Escape') clear()
        const id = event.key.toLowerCase() === 'x' ? rowAtHand() : null
        if (!id) return
        event.preventDefault()
        dispatch({ kind: 'toggle', id, isRange: event.shiftKey, order })
      },
      [clear, order],
    ),
  )

  return useMemo(
    () => ({
      ids: new Set(state.ids),
      isSelecting: isPicking || state.ids.length > 0,
      startSelecting: () => setPicking(true),
      toggle: (id, isRange) => dispatch({ kind: 'toggle', id, isRange, order }),
      toggleAll: () => dispatch({ kind: 'all', ids: order }),
      set: (ids) => dispatch({ kind: 'set', ids }),
      clear,
    }),
    [state.ids, isPicking, order, clear],
  )
}
