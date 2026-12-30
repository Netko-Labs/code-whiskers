import type { CatExpressionName, Point } from '@code-whiskers/ui/brand'
import { HURRIED_READ_SECONDS, READ_SECONDS } from '../constants'
import type { Cell, Clock, Push, Wall } from '../types'
import { newFace, poke } from './face-motion'
import { cellsAround, findSpot, freeReaders, nextPush, readersOf, tilesOf } from './wall'

const SETTLE_SECONDS = 1.4
const RING_SECONDS = 0.5
const FIX_AFTER_SECONDS = 4.4
/** Somebody pointing at a finding gets the time to read it. */
const HELD_AGE = 2.6

const turnOver = (cell: Cell, onTurned: () => void) => {
  cell.flip = { progress: 0, isTurned: false, onTurned }
}

const cheer = (cell: Cell, clock: Clock, ms: number) => {
  cell.gladUntil = performance.now() + ms
  poke(cell.face, 1)
  clock.later(ms + 20, () => {})
}

/** Keeps the wall supplied: asks again later while there is no room. */
export function arrive(wall: Wall, clock: Clock) {
  if (wall.pushes.length >= wall.spots) return
  const spot = wall.isPaused ? null : findSpot(wall, () => Math.random() * 1.6)
  if (!spot) {
    clock.later(600, () => arrive(wall, clock))
    return
  }
  const push = nextPush(wall, spot.cell)
  wall.pushes.push(push)
  for (const cell of [spot.cell, spot.next]) {
    turnOver(cell, () => {
      cell.push = push
      cell.gladUntil = 0
    })
  }
}

const clear = (wall: Wall, push: Push, clock: Clock) => {
  push.state = 'gone'
  wall.pushes = wall.pushes.filter((other) => other !== push)
  for (const cell of tilesOf(wall, push)) {
    turnOver(cell, () => {
      cell.push = null
      cell.face = newFace('approved')
      cheer(cell, clock, 2600)
    })
  }
  for (const cell of readersOf(wall, push)) {
    cell.reads = null
    cheer(cell, clock, 1500)
  }
  const wait = wall.pushes.length ? 1600 + Math.random() * 1400 : 500
  clock.later(wait, () => arrive(wall, clock))
}

const assign = (push: Push, cells: Cell[]) => {
  for (const cell of cells) {
    if (cell.reads === push) continue
    cell.reads = push
    poke(cell.face, 0.9)
  }
}

const stepNew = (wall: Wall, push: Push): boolean => {
  const isSettling = push.age < SETTLE_SECONDS
  const reading = wall.pushes.filter(({ state }) => state === 'reading').length
  const isBusy = reading >= Math.max(1, Math.round(wall.spots * 0.45))
  if (isSettling || isBusy) return isSettling
  const readers = freeReaders(wall, push)
  if (!readers.length) return false
  assign(push, readers)
  push.state = 'reading'
  return true
}

const stepReading = (wall: Wall, push: Push, seconds: number): boolean => {
  const readers = readersOf(wall, push)
  if (!readers.length) {
    const others = freeReaders(wall, push)
    assign(push, others)
    if (!others.length) push.state = 'new'
    return true
  }
  const duration = push.isHurried ? HURRIED_READ_SECONDS : READ_SECONDS
  push.read = Math.min(1, push.read + seconds / duration)
  if (push.read < 1) return true
  push.age = 0
  push.state = push.flaw ? 'marked' : 'clear'
  if (push.flaw) for (const { face } of readers) poke(face, 1.1)
  return true
}

const stepMarked = (wall: Wall, push: Push, seconds: number): boolean => {
  if (push.ring < 1) {
    push.ring = Math.min(1, push.ring + seconds / RING_SECONDS)
    push.age = 0
    return true
  }
  if (wall.hovered === push && !push.fixed) {
    push.age = Math.min(push.age, HELD_AGE)
    return false
  }
  if (push.age <= FIX_AFTER_SECONDS) return true
  push.fixed = Math.min(1, push.fixed + seconds / RING_SECONDS)
  if (push.fixed === 1) {
    push.state = 'clear'
    push.age = 0
  }
  return true
}

/** One frame of one push. Says whether anything about it moves or is about to. */
export function stepPush(wall: Wall, push: Push, seconds: number, clock: Clock): boolean {
  if (wall.isPaused) return false
  push.age += seconds
  if (push.state === 'new') return stepNew(wall, push)
  if (push.state === 'reading') return stepReading(wall, push, seconds)
  if (push.state === 'marked') return stepMarked(wall, push, seconds)
  if (push.age > (push.flaw ? 1.1 : 0.5)) clear(wall, push, clock)
  return true
}

/** Pointing at a push sends every free face around it there at once. */
export function hurry(wall: Wall, push: Push) {
  if (wall.isPaused || (push.state !== 'new' && push.state !== 'reading')) return
  const readers = freeReaders(wall, push, cellsAround(wall, push).length)
  if (!readers.length && !readersOf(wall, push).length) return
  push.isHurried = true
  push.state = 'reading'
  assign(push, readers)
}

const moodOfReader = ({ state, fixed, read }: Push): CatExpressionName => {
  if (state === 'marked') return fixed ? 'approved' : 'found'
  if (state === 'clear') return 'approved'
  return read > 0.72 ? 'thinking' : 'reviewing'
}

export function moodOf(cell: Cell, now: number): CatExpressionName {
  if (cell.gladUntil > now) return 'approved'
  if (cell.reads) return moodOfReader(cell.reads)
  return cell.isSleeper && cell.awakeUntil <= now ? 'sleeping' : 'idle'
}

/** Which way a reader leans: towards its push. */
export const leanOf = (cell: Cell, push: Push): Point => {
  const across = cell.column < push.column ? 1 : cell.column > push.column + 1 ? -1 : 0
  return [across * 0.075, Math.sign(push.row - cell.row) * 0.06]
}

export const isHot = ({ reads }: Cell): boolean =>
  reads?.state === 'marked' && reads.ring > 0.3 && !reads.fixed
