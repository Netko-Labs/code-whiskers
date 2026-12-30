import type { CatExpressionName, Point } from '@code-whiskers/ui/brand'
import type { RefObject } from 'react'

export type CrowdNews = {
  isLeaving: boolean
  hasFailed: boolean
}

export type MouseCrowdProps = CrowdNews & {
  /** The sign-in box: the crowd puts it on whole tiles and looks at its button. */
  boxRef: RefObject<HTMLElement | null>
}

export type CrowdInput = {
  canvas: HTMLCanvasElement
  box: HTMLElement
  isStill: boolean
  news: CrowdNews
}

export type Crowd = {
  tell: (news: CrowdNews) => void
  stop: () => void
}

/** A snippet somebody pushed. With a `bug`, line `at` holds it. */
export type Snippet = {
  file: string
  lines: string[]
  flaw?: { at: number; bug: string; fix: string; says: string }
}

export type PushState = 'new' | 'reading' | 'marked' | 'clear' | 'gone'

export type Push = Snippet & {
  column: number
  row: number
  state: PushState
  /** Seconds in this state. */
  age: number
  /** From 0 to 1: how much was read, how far the ring is drawn, how far the fix is in. */
  read: number
  ring: number
  fixed: number
  isHurried: boolean
}

export type Face = {
  /** Every curve of the drawing, one number after the other. */
  shape: number[]
  mood: CatExpressionName
  /** Eyes change behind a shut lid, so they follow the mood a moment later. */
  eyes: CatExpressionName
  isSettled: boolean
  gaze: Point
  perk: number
  speed: number
  lid: number
  /** Seconds into a blink; null between two. */
  blink: number | null
}

export type Flip = { progress: number; isTurned: boolean; onTurned: () => void }

export type Cell = {
  column: number
  row: number
  x: number
  y: number
  width: number
  height: number
  face: Face
  push: Push | null
  reads: Push | null
  lean: Point
  /** From 0 to 1: how far the tile has turned vermilion. */
  heat: number
  flip: Flip | null
  gladUntil: number
  awakeUntil: number
  isSleeper: boolean
}

export type GridInput = { width: number; height: number; boxHeight: number }

export type Grid = {
  columns: number
  rows: number
  cellWidth: number
  cellHeight: number
  box: { column: number; row: number; columns: number; rows: number }
}

export type CodeType = { pad: number; size: number; charWidth: number; lineHeight: number }

export type Wall = {
  grid: Grid
  /** Edges of the tiles, on whole device pixels. */
  xAt: (column: number) => number
  yAt: (row: number) => number
  type: CodeType
  cells: Cell[]
  cellAt: Map<string, Cell>
  pushes: Push[]
  /** How many pushes the wall holds at once. */
  spots: number
  /** The next snippet. */
  turn: number
  hovered: Push | null
  /** Nobody reviews while the page is leaving or a sign-in just failed. */
  isPaused: boolean
}

export type Spot = { cell: Cell; next: Cell; closeness: number }

export type Clock = {
  run: () => void
  later: (ms: number, act: () => void) => void
  stop: () => void
}

export type Context = CanvasRenderingContext2D

export type FaceColors = { line: string; ground: string; nose: string }
