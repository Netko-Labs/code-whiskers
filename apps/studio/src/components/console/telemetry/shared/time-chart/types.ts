import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import type { ScopeReach } from '../../../shared/console-scope'

/**
 * Equal slices of a window: every lane of a chart, its axis and its readout share them. None of them
 * while a chart is loading or did not load.
 */
export type TimeColumns = {
  from: number
  stepMs: number
  count: number
}

/** What a count of nothing was the answer to. */
export type NoneRead = {
  isNone: boolean
  isPlaceholderData: boolean
  reach: ScopeReach
}

/** Inclusive at both ends, in reading order. */
export type ColumnSpan = {
  start: number
  end: number
}

/** `anchor` is where a selection began; without one the cursor only reads. */
export type CursorState = {
  active: number | null
  anchor: number | null
}

export type CursorMove = {
  key: string
  isExtending: boolean
  count: number
}

export type TimeCursor = {
  active: number | null
  span: ColumnSpan | null
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
  plot: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void
    onPointerMove: (event: PointerEvent<HTMLElement>) => void
    onPointerUp: (event: PointerEvent<HTMLElement>) => void
    onPointerCancel: () => void
  }
  onKeyDown: (event: KeyboardEvent) => void
  release: () => void
}

export type TimeTick = {
  at: number
  /** 0–1 along the window. */
  position: number
  label: string
  /** So near the end that a phone would cut it. */
  isWideOnly: boolean
}

export type TimeChartProps = {
  columns: TimeColumns
  cursor: TimeCursor
  /** The chart in a sentence, with its totals: what a screen reader hears first. */
  label: string
  /** One column, or a selection of them, in words. */
  describe: (span: ColumnSpan) => string
  /** The same in rows beside the pointer. */
  readout: (span: ColumnSpan) => ReactNode
  isSelectable?: boolean
  children: ReactNode
  className?: string
}

export type TimePlotProps = {
  columns: TimeColumns
  cursor: TimeCursor
  children: ReactNode
  className?: string
}

export type TimeLaneProps = TimePlotProps & {
  /** The lane's name and totals; beside the plot when there is room, above it when not. */
  label: ReactNode
}

export type TimeMomentProps = {
  columns: TimeColumns
  cursor: TimeCursor
  /** What the window is called while no moment of it is read. */
  whole: string
  /** What happened then, in words; `null` asks for all of it. */
  describe: (span: ColumnSpan | null) => string
}

export type TimeAxisProps = Pick<TimeChartProps, 'columns' | 'cursor' | 'describe' | 'isSelectable'>

/** As a style: the edge a readout keeps to, and how far from it. */
export type ReadoutPlace = { left: string } | { right: string }

export type TimeReadoutProps = {
  columns: TimeColumns
  span: ColumnSpan
  isSelectable: boolean
  children: ReactNode
}

export type BarSegment = {
  key: string
  value: number
  className: string
}

export type TimeBarsProps = {
  /** One list of segments per column, the first one on the baseline. */
  bars: BarSegment[][]
  /** The value a full-height bar stands for. */
  peak: number
}

/** What a full-height mark stands for, and whether some marks reach past it. */
export type LaneScale = {
  top: number
  isCut: boolean
}

export type PeakTextProps = {
  value: string
  isCut?: boolean
}

export type LaneLabelProps = {
  /** The total the lane was drawn from; absent until it is known. */
  value: string | undefined
  name: string
  children?: ReactNode
}

export type PlotFallbackProps = {
  isError: boolean
  onRetry: () => void
}

export type TimeRangesProps = {
  /** One floating bar per column; nothing where nothing was measured. */
  ranges: ({ from: number; to: number } | null)[]
  /** The value at full height; a bar that goes past it ends in a point. */
  peak: number
}

export type ReadoutRowProps = {
  /** The mark this row explains, as a background class. */
  swatch?: string
  label: string
  value: string
}
