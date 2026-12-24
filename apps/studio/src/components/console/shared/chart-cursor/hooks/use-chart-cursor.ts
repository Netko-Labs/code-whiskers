import { useCallback, useRef, useState } from 'react'
import { useDocumentPointerDown } from '@/shared/dom-events'
import type { ChartCursor } from '../types'

/** The column being read: under the pointer, under the last tap, or where the arrow keys went. */
export function useChartCursor(): ChartCursor {
  const [active, setActive] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  // A finger never hovers away, so the next press outside is what lets go of its column.
  const letGo = useCallback((event: PointerEvent) => {
    if (!ref.current?.contains(event.target as Node)) setActive(null)
  }, [])
  useDocumentPointerDown(letGo, active !== null)

  return {
    active,
    move: setActive,
    frame: {
      ref,
      onPointerLeave: (event) => {
        if (event.pointerType !== 'touch') setActive(null)
      },
      // The finger went on to scroll the page: it was not reading.
      onPointerCancel: () => setActive(null),
    },
  }
}
