import { type PointerEvent as ReactPointerEvent, useCallback, useState } from 'react'
import { useDocumentPointerDown } from '@/shared/dom-events'
import type { ColumnSpan, CursorState, TimeCursor } from '../types'
import { columnAt, moveCursor, spanOf } from '../utils'
import { READING } from '../values'

function columnUnder(event: ReactPointerEvent<HTMLElement>, count: number): number | null {
  const box = event.currentTarget.getBoundingClientRect()
  return columnAt((event.clientX - box.left) / box.width, count)
}

/**
 * One cursor for a whole chart. Hover or a tap reads; a mouse drag, or Shift and the arrows,
 * selects; letting go, or Enter, hands the selection over. A click is a selection of one column.
 */
export function useTimeCursor(count: number, onSelect?: (span: ColumnSpan) => void): TimeCursor {
  const [state, setState] = useState<CursorState>(READING)
  const span = spanOf(state)
  const release = () => setState(READING)

  // A finger never hovers away, so its next press beside the plots lets go of the column. A link
  // does not: in a table of charts it leads to the moment being read.
  const letGo = useCallback((event: PointerEvent) => {
    if (!(event.target as Element).closest('[data-plot], a')) setState(READING)
  }, [])
  useDocumentPointerDown(letGo, state.active !== null)

  return {
    active: state.active,
    span,
    onPointerLeave: (event) => {
      if (event.pointerType !== 'touch' && !span) release()
    },
    plot: {
      onPointerDown: (event) => {
        const column = columnUnder(event, count)
        if (column === null) return
        const isSelecting = !!onSelect && event.pointerType !== 'touch' && event.button === 0
        if (isSelecting) event.currentTarget.setPointerCapture(event.pointerId)
        setState({ active: column, anchor: isSelecting ? column : null })
      },
      onPointerMove: (event) => {
        const column = columnUnder(event, count)
        setState((current) =>
          current.active === column ? current : { ...current, active: column },
        )
      },
      onPointerUp: () => {
        if (!span || !onSelect) return
        release()
        onSelect(span)
      },
      onPointerCancel: release,
    },
    onKeyDown: (event) => {
      if (event.key === 'Enter' && onSelect && state.active !== null) {
        event.preventDefault()
        release()
        onSelect(span ?? { start: state.active, end: state.active })
        return
      }
      const next = moveCursor(state, { key: event.key, isExtending: event.shiftKey, count })
      if (!next) return
      event.preventDefault()
      setState(next)
    },
    release,
  }
}
