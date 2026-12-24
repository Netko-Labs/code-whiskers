import { type RefObject, useEffect, useRef } from 'react'
import type { SpanSelection } from '../../../lib'
import { AXIS_HEIGHT } from '../values'

/**
 * Brings the selected line into view. Beside its details the list scrolls by itself and the page
 * stays put; where details open in place the page scrolls, and only for a span the reader picked.
 */
export function useReveal({ current, picked }: SpanSelection): RefObject<HTMLDivElement | null> {
  const paneRef = useRef<HTMLDivElement>(null)
  const { spanId } = current.span
  const isPicked = picked !== undefined

  useEffect(() => {
    const pane = paneRef.current
    const row = pane?.querySelector(`[data-span="${CSS.escape(spanId)}"]`)
    if (!pane || !row) return
    if (getComputedStyle(pane).overflowY !== 'auto') {
      if (isPicked) row.scrollIntoView({ block: 'nearest' })
      return
    }
    const { top, bottom } = pane.getBoundingClientRect()
    const line = row.getBoundingClientRect()
    if (line.top >= top + AXIS_HEIGHT && line.top < bottom - AXIS_HEIGHT) return
    pane.scrollTop += line.top - top - pane.clientHeight / 2
  }, [spanId, isPicked])

  return paneRef
}
