import { GROUNDS, INK, PAPER, TILE_BACK, VERMILION } from '../constants'
import type { Cell, Context, Wall } from '../types'
import { easeInOut, paintPush } from './code-paint'
import { paintFace } from './face-paint'

const FACE_SHARE = 0.84
const FACE_SIZE = 1024

const paintMouse = (context: Context, cell: Cell) => {
  const { x, y, width, height, face, lean, heat } = cell
  const ground = GROUNDS[(cell.column + cell.row) % 2] ?? PAPER
  const scale = (Math.min(width, height) * FACE_SHARE) / FACE_SIZE
  const [centerX, centerY] = [x + width * (0.5 + lean[0]), y + height * (0.5 + lean[1])]

  context.fillStyle = ground
  context.fillRect(x, y, width, height)
  if (heat < 1) {
    paintFace(context, face, [centerX, centerY], scale, { line: INK, ground, nose: VERMILION })
  }
  if (heat === 0) return
  context.beginPath()
  context.arc(centerX, centerY, Math.hypot(width, height) * 0.72 * heat, 0, Math.PI * 2)
  context.clip()
  context.fillStyle = VERMILION
  context.fillRect(x, y, width, height)
  paintFace(context, face, [centerX, centerY], scale, {
    line: PAPER,
    ground: VERMILION,
    nose: INK,
  })
}

/** Folds a tile around its middle, so that its other side can come up. */
const foldTile = (context: Context, { x, y, width, height }: Cell, progress: number) => {
  const middle = y + height / 2
  context.fillStyle = TILE_BACK
  context.fillRect(x, y, width, height)
  context.translate(0, middle)
  context.scale(1, Math.max(0.001, Math.abs(Math.cos(Math.PI * easeInOut(progress)))))
  context.translate(0, -middle)
  context.beginPath()
  context.rect(x, y, width, height)
  context.clip()
}

export function paintWall(context: Context, wall: Wall) {
  for (const cell of wall.cells) {
    context.save()
    context.beginPath()
    context.rect(cell.x, cell.y, cell.width, cell.height)
    context.clip()
    if (cell.flip) foldTile(context, cell, Math.min(1, cell.flip.progress))
    if (cell.push) paintPush(context, wall, cell.push)
    else paintMouse(context, cell)
    context.restore()
  }
}
