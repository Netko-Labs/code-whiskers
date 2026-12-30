import { earCurves, hair, middleOf, mirror, place, shift, toPath, turn, wholeArc } from './curves'
import { FACE_MOODS, IDLE_MOOD, NOSE } from './moods'
import type { CatExpressionName, Curve, Face, FaceMood, FacePart, Point } from './types'
import { FACE_CENTER } from './values'

const drawFace = (mood: FaceMood): Face => {
  const m = { ...IDLE_MOOD, ...mood }
  const pose = turn(FACE_CENTER, m.tilt, m.drop)
  const draw = (curve: Curve, isClosed = true) => toPath(place(curve, pose), isClosed)
  const part = (curves: Curve[]): FacePart => ({
    d: curves.map((curve) => draw(curve)).join(''),
    pivot: middleOf(place(curves[0] as Curve, pose)),
  })
  const whiskers = (lines: Curve[]) => ({
    d: lines.map((line) => draw(line)),
    pivot: middleOf(lines.flatMap((line) => place(line.slice(0, 2), pose))) as Point,
  })

  return {
    ears: {
      left: part(earCurves(m.ear)),
      right: part(earCurves(m.rightEar ?? m.ear).map(mirror)),
    },
    head: draw(wholeArc(m.dome), false),
    eyes: { left: part([m.eye]), right: part([m.rightEye ?? mirror(m.eye)]) },
    nose: draw(place(NOSE, shift(...m.nose))),
    whiskers: {
      left: whiskers(m.whiskers.map((line) => hair(line))),
      right: whiskers((m.rightWhiskers ?? m.whiskers).map((line) => mirror(hair(line)))),
    },
    chin: draw(wholeArc(m.chin), false),
    brows: {
      ...(m.brow && { left: draw(m.brow, false) }),
      ...(m.rightBrow && { right: draw(mirror(m.rightBrow), false) }),
    },
  }
}

/** The mouse, drawn once a mood. */
export const FACES = Object.fromEntries(
  Object.entries(FACE_MOODS).map(([name, mood]) => [name, drawFace(mood)]),
) as Record<CatExpressionName, Face>
