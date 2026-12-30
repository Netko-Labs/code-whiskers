import type { CatExpressionName, Point } from '@code-whiskers/ui/brand'
import type { Face } from '../types'
import { EYES, NOSE, SHAPES } from './face-shape'

const [EYES_START] = EYES
const SHUT = 0.07
const BLINK_SECONDS = 0.17
const HAS_NO_BLINK = new Set<CatExpressionName>(['sleeping', 'approved'])

const isEye = (index: number) => index >= EYES_START && index < NOSE

export const newFace = (mood: CatExpressionName, gaze: Point = [0, 0]): Face => ({
  shape: [...SHAPES[mood]],
  mood,
  eyes: mood,
  isSettled: true,
  gaze,
  perk: 0,
  speed: 0,
  lid: 1,
  blink: null,
})

/** Its ears go up and it springs back. */
export const poke = (face: Face, force: number) => {
  face.speed += force * 11
}

export const blink = (face: Face) => {
  if (face.blink === null && !HAS_NO_BLINK.has(face.mood)) face.blink = 0
}

/** The part of the way to go in this frame, at any frame rate. */
export const share = (seconds: number, rate: number) => 1 - Math.exp(-seconds * rate)

const stepShape = (face: Face, seconds: number) => {
  const wanted = SHAPES[face.mood]
  const part = share(seconds, face.mood === 'sleeping' ? 5 : 13)
  let farthest = 0
  face.shape = face.shape.map((value, index) => {
    if (isEye(index)) return value
    const distance = (wanted[index] ?? value) - value
    farthest = Math.max(farthest, Math.abs(distance))
    return value + distance * part
  })
  if (farthest >= 0.4) return
  face.shape = face.shape.map((value, index) => (isEye(index) ? value : (wanted[index] ?? value)))
  face.isSettled = true
}

const stepLid = (face: Face, seconds: number): boolean => {
  if (face.eyes !== face.mood) {
    face.blink = null
    face.lid = Math.max(SHUT, face.lid - seconds * 15)
    if (face.lid === SHUT) {
      const wanted = SHAPES[face.mood]
      face.eyes = face.mood
      face.shape = face.shape.map((value, index) =>
        isEye(index) ? (wanted[index] ?? value) : value,
      )
    }
    return true
  }
  if (face.blink !== null) {
    face.blink += seconds
    const isOver = face.blink > BLINK_SECONDS
    face.lid = isOver ? 1 : Math.max(SHUT, Math.abs(1 - (face.blink * 2) / BLINK_SECONDS))
    if (isOver) face.blink = null
    return true
  }
  if (face.lid === 1) return false
  face.lid = Math.min(1, face.lid + seconds * 9)
  return true
}

const stepPerk = (face: Face, seconds: number): boolean => {
  face.speed += (-230 * face.perk - 13 * face.speed) * seconds
  face.perk += face.speed * seconds
  if (Math.abs(face.perk) > 0.003 || Math.abs(face.speed) > 0.05) return true
  face.perk = 0
  face.speed = 0
  return false
}

export const stepToward = (from: Point, to: Point, part: number): [Point, boolean] => {
  const [x, y] = [to[0] - from[0], to[1] - from[1]]
  if (Math.abs(x) < 0.002 && Math.abs(y) < 0.002) return [to, false]
  return [[from[0] + x * part, from[1] + y * part], true]
}

/** One frame towards a mood and a place to look at. Says whether anything still moves. */
export function stepFace(
  face: Face,
  seconds: number,
  mood: CatExpressionName,
  look: Point,
): boolean {
  if (mood !== face.mood) {
    face.mood = mood
    face.isSettled = false
  }
  const [gaze, isTurning] = stepToward(face.gaze, look, share(seconds, 11))
  face.gaze = gaze
  const isChanging = !face.isSettled
  if (isChanging) stepShape(face, seconds)
  const isBlinking = stepLid(face, seconds)
  const isPerking = stepPerk(face, seconds)
  return isTurning || isChanging || isBlinking || isPerking
}
