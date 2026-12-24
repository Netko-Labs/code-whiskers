import { useCallback, useRef, useState } from 'react'
import { useDocumentPointerDown } from '@/shared/dom-events'
import type { TimelineCursor } from '../types'

/** One column under the pointer, the finger or the arrow keys. */
export function useTimelineCursor(): TimelineCursor {
  const [active, setActive] = useState<number | null>(null)
  const timelineRef = useRef<HTMLDivElement>(null)

  // A finger never hovers away, so the next press outside is what lets go of its column.
  const letGo = useCallback((event: PointerEvent) => {
    if (!timelineRef.current?.contains(event.target as Node)) setActive(null)
  }, [])
  useDocumentPointerDown(letGo, active !== null)

  return { active, timelineRef, move: setActive }
}
