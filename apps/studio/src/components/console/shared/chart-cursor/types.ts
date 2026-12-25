import type { PointerEvent, ReactNode, RefObject } from 'react'

/** Spread over the element a finger has to press outside of to let go of its column. */
type ChartFrame = {
  ref: RefObject<HTMLDivElement | null>
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
  onPointerCancel: () => void
}

export type ChartCursor = {
  active: number | null
  move: (column: number | null) => void
  frame: ChartFrame
}

export type ColumnAxisProps = Pick<ChartCursor, 'active' | 'move'> & {
  /** What a column is. */
  label: string
  count: number
  /** One column in a sentence, for whoever cannot see it. */
  describe: (column: number) => string | undefined
  children: ReactNode
}

export type ColumnGuidesProps = Pick<ChartCursor, 'active'> & {
  count: number
  ticks: { index: number }[]
  className?: string
}
