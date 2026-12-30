import {
  CODE_FONT,
  CODE_HAIRLINE,
  FILE_NAME,
  INK,
  LONGEST_LINE,
  NOTE_FONT,
  PAPER,
  UNREAD,
  VERMILION,
} from '../constants'
import type { CodeType, Context, Push, Wall } from '../types'
import { cellAt } from './wall'

const LINES = 3
const NOTE_GAP = 12
const FULL_TURN = Math.PI * 2

export const easeInOut = (part: number) =>
  part < 0.5 ? 2 * part ** 2 : 1 - (-2 * part + 2) ** 2 / 2

/** The largest type the longest line fits two tiles with. */
export function codeTypeOf(context: Context, cellWidth: number): CodeType {
  const pad = Math.round(Math.min(18, cellWidth * 0.1))
  context.font = `500 100px ${CODE_FONT}`
  const widthPerPixel = context.measureText('0').width / 100
  const fitting = (2 * cellWidth - 2 * pad) / LONGEST_LINE / widthPerPixel
  const size = Math.min(15, Math.floor(fitting * 4) / 4)
  return { pad, size, charWidth: size * widthPerPixel, lineHeight: Math.round(size * 1.62) }
}

/** Characters per line that were read so far. */
export const readPerLine = ({ lines, read, state }: Push): number[] => {
  let left = state === 'new' ? 0 : read * lines.reduce((sum, line) => sum + line.length, 0)
  return lines.map((line) => {
    const count = Math.min(line.length, Math.max(0, left))
    left -= line.length
    return count
  })
}

export const isFlagged = ({ state, flaw }: Push) =>
  !!flaw && (state === 'marked' || state === 'clear')

export const lineTextOf = ({ lines, flaw, fixed }: Push, index: number): string => {
  const line = lines[index] ?? ''
  return flaw && flaw.at === index && fixed ? line.replace(flaw.bug, () => flaw.fix) : line
}

const noteOf = (push: Push): string => {
  if (push.fixed) return `${push.file}, next push`
  return isFlagged(push) ? (push.flaw?.says ?? push.file) : push.file
}

const paintRing = (context: Context, push: Push, type: CodeType, x: number, baseline: number) => {
  if (!push.flaw || !isFlagged(push)) return
  const part = push.fixed ? 1 - easeInOut(push.fixed) : easeInOut(push.ring)
  if (part <= 0.01) return
  const { at, bug, fix } = push.flaw
  const width = (push.fixed ? fix : bug).length * type.charWidth
  const start = (push.lines[at] ?? '').indexOf(bug) * type.charWidth
  context.strokeStyle = VERMILION
  context.lineWidth = Math.max(2.25, type.size * 0.19)
  context.lineCap = 'round'
  context.beginPath()
  context.ellipse(
    x + start + width / 2,
    baseline - type.size * 0.34,
    width / 2 + type.size * 0.47,
    type.size * 0.98,
    -0.05,
    -2.2,
    -2.2 + FULL_TURN * 0.985 * part,
  )
  context.stroke()
}

/** A canvas cannot switch ligatures off, so signs are drawn one by one: `<=` has to stay `<=`. */
const typeOut = (context: Context, text: string, x: number, y: number, { charWidth }: CodeType) => {
  for (const { 0: run, index } of text.matchAll(/\w+|[^\w\s]/g)) {
    context.fillText(run, x + index * charWidth, y)
  }
}

export function paintPush(context: Context, wall: Wall, push: Push) {
  const { type } = wall
  const [left, top] = [wall.xAt(push.column), wall.yAt(push.row)]
  const [width, height] = [wall.xAt(push.column + 2) - left, wall.yAt(push.row + 1) - top]
  context.fillStyle = INK
  context.fillRect(left, top, width, height)
  const hasPushAbove = [0, 1].some((i) => cellAt(wall, push.column + i, push.row - 1)?.push)
  if (hasPushAbove) {
    context.fillStyle = CODE_HAIRLINE
    context.fillRect(left, top, width, 1)
  }

  const x = left + type.pad
  const noteHeight = Math.round(type.size * 0.95)
  const block = noteHeight + NOTE_GAP + type.lineHeight * LINES
  const noteBaseline = Math.round(top + (height - block) / 2 + noteHeight)
  const isLoud = isFlagged(push) && !push.fixed
  context.font = `${isLoud ? 600 : 400} ${Math.max(11.5, type.size - 1)}px ${NOTE_FONT}`
  context.fillStyle = isLoud ? PAPER : FILE_NAME
  context.fillText(noteOf(push), x, noteBaseline)

  context.font = `500 ${type.size}px ${CODE_FONT}`
  const read = readPerLine(push)
  push.lines.forEach((_, index) => {
    const text = lineTextOf(push, index)
    const baseline =
      noteBaseline + NOTE_GAP + type.lineHeight * (index + 1) - Math.round(type.lineHeight * 0.28)
    const lit = push.read >= 1 ? text.length : Math.round(read[index] ?? 0)
    context.fillStyle = UNREAD
    typeOut(context, text.slice(lit), x + lit * type.charWidth, baseline, type)
    context.fillStyle = PAPER
    typeOut(context, text.slice(0, lit), x, baseline, type)
    if (push.flaw?.at === index) paintRing(context, push, type, x, baseline)
  })
}
