import { useNavigate } from '@tanstack/react-router'
import { useCallback, useRef } from 'react'
import type { SpanSelection, Trace } from '../types'
import { spanToExplain } from '../utils'

/** The URL owns the picked span, so a link can land on it. */
export function useSpanSelection(trace: Trace, spanId: string | undefined): SpanSelection {
  const navigate = useNavigate({ from: '/console/traces/$traceId' })
  const asideRef = useRef<HTMLElement>(null)
  const picked = spanId === undefined ? undefined : trace.nodes.get(spanId)
  const select = useCallback(
    (next: string | undefined) => {
      // Open in place, the same row closes it again; beside the list it just stays selected.
      const isInPlace = !asideRef.current?.checkVisibility()
      const span = next === spanId && isInPlace ? undefined : next
      void navigate({
        search: (previous) => ({ ...previous, span }),
        replace: true,
        resetScroll: false,
      })
    },
    [navigate, spanId],
  )

  return { current: picked ?? spanToExplain(trace), picked, select, asideRef }
}
