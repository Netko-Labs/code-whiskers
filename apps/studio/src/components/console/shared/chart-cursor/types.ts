import type { PointerEvent, RefObject } from 'react'

/** Spread over the element a finger has to press outside of to let go of its column. */
export type ChartFrame = {
  ref: RefObject<HTMLDivElement | null>
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
  onPointerCancel: () => void
}

export type ChartCursor = {
  active: number | null
  move: (column: number | null) => void
  frame: ChartFrame
}
