import type { Point } from '@code-whiskers/ui/brand'
import type { Cell, Push, Wall } from '../types'
import { readPerLine } from './code-paint'

/** How far a face turns towards a place: more the farther it is, never past 1. */
export function lookAt(
  { grid }: Pick<Wall, 'grid'>,
  cell: Cell,
  [x, y]: Point,
  ease: number,
): Point {
  const across = (x - cell.x - cell.width / 2) / grid.cellWidth
  const down = (y - cell.y - cell.height / 2) / grid.cellHeight
  const distance = Math.hypot(across, down)
  if (!distance) return [0, 0]
  return [across / (distance + ease), down / (distance + ease)]
}

/** Where on the page the reading of a push has got to. */
export function readingPoint(wall: Wall, push: Push): Point {
  const { pad, charWidth, lineHeight } = wall.type
  const left = wall.xAt(push.column) + pad
  const top = wall.yAt(push.row) + wall.grid.cellHeight / 2 - lineHeight * 0.6
  if (push.flaw && push.state === 'marked') {
    const { at, bug } = push.flaw
    const start = (push.lines[at] ?? '').indexOf(bug)
    return [left + (start + bug.length / 2) * charWidth, top + lineHeight * at]
  }
  const read = readPerLine(push)
  const line = Math.max(0, read.filter((count) => count > 0).length - 1)
  return [left + (read[line] ?? 0) * charWidth, top + lineHeight * line]
}
