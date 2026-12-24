import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import type { Interval, SpanNode, Trace, TracePartProps } from '../../lib'

type RowShape = {
  key: string
  /** 1 at the top, the way a tree counts. */
  level: number
  /** Absent when nothing is under it. */
  isOpen: boolean | undefined
  isOpenByDefault: boolean
  /** Place among its siblings, for a reader who hears the tree. */
  position: { index: number; of: number }
}

export type SpanRowShape = RowShape & {
  kind: 'span'
  node: SpanNode
  /** Another service than the span above it: the only time its name is news. */
  isHandover: boolean
}

/** The same call made over and over, in one line until it is opened. */
export type GroupRowShape = RowShape & {
  kind: 'group'
  nodes: SpanNode[]
}

export type WaterfallRow = SpanRowShape | GroupRowShape

/** The words of a line, whether the eye gets them as text or as a color. */
export type LineWords = {
  name: string
  service: string
  /** Its service is printed on the line, not left to the line above. */
  isServiceShown: boolean
  took: string
  /** How many spans the line stands for. */
  count?: number
  isFailed?: boolean
}

export type AxisTick = {
  percent: number
  /** Absent this close to the end, where it would run into the edge. */
  label?: string
}

/** Where the pointer reads the time: its share of the axis, and how long the axis is on screen. */
export type AxisReading = {
  share: number
  axisWidth: number
}

/** What a key does to a tree; an index is a place among the rows on screen. */
export type TreeMove = { kind: 'focus'; index: number } | { kind: 'toggle' } | { kind: 'select' }

export type WaterfallProps = TracePartProps

export type WaterfallRows = {
  rows: WaterfallRow[]
  toggle: (row: WaterfallRow) => void
}

/** What the keys do to the line in focus. */
export type TreeActions = {
  toggle: (row: WaterfallRow) => void
  select: (spanId: string | undefined) => void
}

export type TreeFocus = {
  treeRef: RefObject<HTMLDivElement | null>
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

export type RowProps = {
  durationMs: number
  onToggle: (row: WaterfallRow) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

export type SpanRowProps = RowProps & {
  row: SpanRowShape
  trace: Trace
  isSelected: boolean
  /** Picked by the reader: where there is no room beside the list, its details open here. */
  isPicked: boolean
  onSelect: (spanId: string | undefined) => void
}

export type GroupRowProps = RowProps & {
  row: GroupRowShape
}

export type RowNameProps = {
  row: WaterfallRow
  onToggle: (row: WaterfallRow) => void
  name: string
  service: string | undefined
  isFailed?: boolean
  /** How many spans the line stands for. */
  count?: number
}

export type BarProps = {
  durationMs: number
  /** The whole of it, drawn pale: the time somebody waited. */
  time?: Interval
  /** The part drawn firm. */
  busy: Interval[]
  isFailed?: boolean
}

export type TimePaneProps = {
  paneRef: RefObject<HTMLDivElement | null>
  durationMs: number
  /** What stands over the names. */
  corner: ReactNode
  children: ReactNode
}

export type FailedNavProps = TracePartProps
