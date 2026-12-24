import { ENSO_CENTER, ENSO_R } from '@code-whiskers/ui/brand'
import type { CSSProperties } from 'react'
import {
  FIRST_STROKE_MS,
  LEADER_FROM,
  LEADER_TO,
  MARK_BOX,
  NOTE_AFTER_MS,
  NOTE_LEVEL,
  REVEAL_MARGIN,
  STROKE_EVERY_MS,
} from './constants'
import type { Degrees, LoopCorner, LoopRound } from './types'
import { CORNERS } from './values'

const [CENTER_X, CENTER_Y] = ENSO_CENTER

/** Rounded, because the server's engine and the browser's differ in the last digits. */
function onRing(degrees: Degrees): string {
  const radians = (degrees * Math.PI) / 180
  const x = CENTER_X + ENSO_R * Math.cos(radians)
  const y = CENTER_Y + ENSO_R * Math.sin(radians)
  return `${x.toFixed(1)} ${y.toFixed(1)}`
}

/** The way the brush goes for one round, a little longer than its stroke at both ends. */
export function revealPath([from, to]: LoopRound['arc']): string {
  const start = from - REVEAL_MARGIN
  const end = to + REVEAL_MARGIN
  const isLong = end - start > 180 ? 1 : 0
  return `M${onRing(start)} A${ENSO_R} ${ENSO_R} 0 ${isLong} 1 ${onRing(end)}`
}

/** A level line from the ring out to where the note's text starts. */
export function leaderPath(corner: LoopCorner): string {
  const { x, y } = CORNERS[corner]
  return `M${CENTER_X + x * LEADER_FROM} ${CENTER_Y + y * NOTE_LEVEL} H${CENTER_X + x * LEADER_TO}`
}

const share = (value: number, of: number) => `${((value / of) * 100).toFixed(2)}%`

/** The outer end of the line as shares of the mark, so the note stays on it at any size. */
export function noteStyle(corner: LoopCorner): CSSProperties {
  const { x, y } = CORNERS[corner]
  const toSide = x === 1 ? CENTER_X - MARK_BOX.x : MARK_BOX.x + MARK_BOX.width - CENTER_X
  return {
    '--note-x': share(toSide + LEADER_TO, MARK_BOX.width),
    '--note-y': share(CENTER_Y + y * NOTE_LEVEL - MARK_BOX.y, MARK_BOX.height),
  } as CSSProperties
}

export function strokeDelay(index: number): CSSProperties {
  return { animationDelay: `${FIRST_STROKE_MS + index * STROKE_EVERY_MS}ms` }
}

/** The pull request is there first; each round's note waits for its stroke. */
export function noteDelay(order: number): CSSProperties {
  const delay = order === 0 ? 0 : FIRST_STROKE_MS + (order - 1) * STROKE_EVERY_MS + NOTE_AFTER_MS
  return { animationDelay: `${delay}ms` }
}
