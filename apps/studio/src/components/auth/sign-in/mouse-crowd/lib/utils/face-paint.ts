import { FACE_CENTER, FACES, type Point } from '@code-whiskers/ui/brand'
import type { Context, Face, FaceColors } from '../types'
import { BROW_OPACITY, BROWS, CHIN, EARS, EYES, HEAD, NOSE, SHAPES, WHISKERS } from './face-shape'

const [MIDDLE] = FACE_CENTER
const LINE_WEIGHT = 48
const BROW_WEIGHT = 29
const WHISKER_LENGTH = 315
const IDLE_CROWN = SHAPES.idle[HEAD + 7] ?? 0
const EAR_ROOT = { fromMiddle: 192, y: 440 }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const radians = (degrees: number) => (degrees * Math.PI) / 180

const trace = (context: Context, shape: number[], start: number, cubics: number) => {
  const n = (offset: number) => shape[start + offset] ?? 0
  context.moveTo(n(0), n(1))
  for (let i = 2; i < 2 + cubics * 6; i += 6) {
    context.bezierCurveTo(n(i), n(i + 1), n(i + 2), n(i + 3), n(i + 4), n(i + 5))
  }
}

const paintEars = (context: Context, { shape, gaze: [x, y] }: Face, perk: number) => {
  for (const [index, start] of EARS.entries()) {
    const side = index === 0 ? -1 : 1
    const rootX = MIDDLE + side * EAR_ROOT.fromMiddle
    context.save()
    context.translate(rootX - x * 38, EAR_ROOT.y - y * 30 - perk * 22)
    context.rotate(radians(-side * perk * 7))
    context.translate(-rootX, -EAR_ROOT.y)
    context.beginPath()
    trace(context, shape, start, 4)
    context.closePath()
    trace(context, shape, start + 26, 4)
    context.closePath()
    context.fill('evenodd')
    context.restore()
  }
}

const paintEyes = (context: Context, face: Face, perk: number) => {
  const { shape, lid, eyes } = face
  const [x, y] = face.gaze
  const { left, right } = FACES[eyes].eyes
  for (const [index, { pivot }] of [left, right].entries()) {
    const [pivotX, pivotY] = pivot
    context.save()
    context.translate(pivotX + x * 76, pivotY + y * 62)
    context.scale(1 + (1 - lid) * 0.15, lid * (1 + perk * 0.1))
    context.translate(-pivotX, -pivotY)
    context.beginPath()
    trace(context, shape, EYES[index] ?? 0, 4)
    context.fill()
    context.restore()

    const opacity = shape[BROW_OPACITY + index] ?? 0
    if (opacity <= 0.02) continue
    context.save()
    context.globalAlpha = opacity
    context.translate(x * 60, y * 50)
    context.lineWidth = BROW_WEIGHT
    context.beginPath()
    trace(context, shape, BROWS[index] ?? 0, 1)
    context.stroke()
    context.restore()
  }
}

/** Bends each hair more the farther it is from its root. */
const liftWhiskers = (shape: number[], perk: number) =>
  shape.map((value, index) => {
    const isHeight = index >= WHISKERS[0] && index < CHIN && index % 2 === 1
    if (!isHeight) return value
    const root = index < WHISKERS[2] ? 355 : 669
    const isUpper = index < WHISKERS[1] || (index >= WHISKERS[2] && index < WHISKERS[3])
    const reach = clamp(Math.abs((shape[index - 1] ?? 0) - root) / WHISKER_LENGTH, 0, 1.1)
    return value + perk * (isUpper ? -40 : -26) * reach ** 2
  })

const paintWhiskers = (context: Context, { shape, gaze: [x, y] }: Face, perk: number) => {
  const lifted = Math.abs(perk) < 0.01 ? shape : liftWhiskers(shape, perk)
  context.save()
  context.translate(x * 46, y * 40)
  context.beginPath()
  for (const start of WHISKERS) trace(context, lifted, start, 6)
  context.fill()
  context.restore()
}

/** Near parts move further than far ones: that is all it takes for a flat face to look round. */
export function paintFace(
  context: Context,
  face: Face,
  [atX, atY]: Point,
  scale: number,
  { line, ground, nose }: FaceColors,
) {
  const { shape, gaze } = face
  const [x, y] = gaze
  const perk = clamp(face.perk, -0.6, 1.3)
  // Moods sit at different heights: this is the middle of the face as it is now
  const middleY = MIDDLE + ((shape[HEAD + 7] ?? 0) - IDLE_CROWN) * 0.75

  context.save()
  context.translate(atX, atY - perk * scale * 28)
  context.scale(scale, scale)
  context.translate(0, MIDDLE - middleY)
  context.rotate(radians(x * 7))
  context.scale(1, 1 + 0.03 * perk)
  context.translate(-MIDDLE + x * 34, -MIDDLE + y * 26)
  context.lineCap = 'round'
  context.fillStyle = line
  context.strokeStyle = line
  paintEars(context, face, perk)

  context.lineWidth = LINE_WEIGHT
  context.fillStyle = ground
  context.beginPath()
  trace(context, shape, HEAD, 2)
  context.fill()
  context.stroke()

  context.save()
  context.translate(x * 22, y * 14)
  context.beginPath()
  trace(context, shape, CHIN, 2)
  context.stroke()
  context.restore()

  context.fillStyle = line
  paintEyes(context, face, perk)
  paintWhiskers(context, face, perk)

  context.translate(x * 98, y * 76)
  context.fillStyle = nose
  context.beginPath()
  trace(context, shape, NOSE, 4)
  context.fill()
  context.restore()
}
