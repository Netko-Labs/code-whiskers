import type { Curve, Ear, HalfArc, Point } from './types'

type Transform = (x: number, y: number) => Point

export const FACE_SIZE = 1024
const MIDDLE = FACE_SIZE / 2
// How far a cubic's handle reaches to draw a quarter of a circle
const KAPPA = 0.552285
const EAR_WEIGHT = 75

const points = (curve: Curve): Point[] =>
  Array.from({ length: curve.length / 2 }, (_, i) => [
    curve[i * 2] as number,
    curve[i * 2 + 1] as number,
  ])

export const place = (curve: Curve, transform: Transform): Curve =>
  points(curve).flatMap(([x, y]) => transform(x, y))

export const mirror = (curve: Curve) => place(curve, (x, y) => [FACE_SIZE - x, y])

export const shift =
  (dx: number, dy: number): Transform =>
  (x, y) => [x + dx, y + dy]

export const turn = ([cx, cy]: Point, degrees: number, drop = 0): Transform => {
  const angle = (degrees * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return (x, y) => [
    cx + (x - cx) * cos - (y - cy) * sin,
    cy + drop + (x - cx) * sin + (y - cy) * cos,
  ]
}

export const middleOf = (curve: Curve): Point => {
  const all = points(curve)
  const between = (values: number[]) => Math.round((Math.min(...values) + Math.max(...values)) / 2)
  return [between(all.map(([x]) => x)), between(all.map(([, y]) => y))]
}

const round = (value: number) => String(Math.round(value * 100) / 100)

export const toPath = (curve: Curve, isClosed = true) => {
  const [start, ...rest] = points(curve).map((point) => point.map(round).join(' '))
  const cubics = Array.from(
    { length: rest.length / 3 },
    (_, i) => `C${rest.slice(i * 3, i * 3 + 3).join(' ')}`,
  )
  return `M${start}${cubics.join('')}${isClosed ? 'Z' : ''}`
}

export const oval = ([x, y, rx, ry, tilt]: Ear): Curve => {
  const [a, b] = [rx * KAPPA, ry * KAPPA]
  return place(
    // biome-ignore format: one cubic a line
    [
      0, -ry,
      a, -ry, rx, -b, rx, 0,
      rx, b, a, ry, 0, ry,
      -a, ry, -rx, b, -rx, 0,
      -rx, -b, -a, -ry, 0, -ry,
    ].map((n, i) => n + (i % 2 ? y : x)),
    turn([x, y], tilt),
  )
}

/** The ear and the hole in it. */
export const earCurves = ([x, y, rx, ry, tilt]: Ear): [Curve, Curve] => [
  oval([x, y, rx, ry, tilt]),
  oval([x, y, rx - EAR_WEIGHT, ry - EAR_WEIGHT, tilt]),
]

export const wholeArc = ([x, y, cx, cy, topX, topY]: HalfArc): Curve =>
  // biome-ignore format: one cubic a line
  [
    x, y,
    cx, cy, topX, topY, MIDDLE, topY,
    FACE_SIZE - topX, topY, FACE_SIZE - cx, cy, FACE_SIZE - x, y,
  ]

/** One line grown into a hair: round at both ends, `root` wide where it starts and `tip` at its end. */
export const hair = (line: Curve, root = 17, tip = 8): Curve => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = points(line) as [Point, Point, Point, Point]
  const outLength = Math.hypot(x1 - x0, y1 - y0)
  const inLength = Math.hypot(x3 - x2, y3 - y2)
  const [ox, oy] = [(x1 - x0) / outLength, (y1 - y0) / outLength]
  const [ix, iy] = [(x3 - x2) / inLength, (y3 - y2) / inLength]
  const atRoot = (side: number, along: number): Point => [
    x0 + side * oy * root + along * ox,
    y0 - side * ox * root + along * oy,
  ]
  const atTip = (side: number, along: number): Point => [
    x3 + side * iy * tip + along * ix,
    y3 - side * ix * tip + along * iy,
  ]
  return [
    atRoot(-1, 0),
    ...[atRoot(-1, outLength), atTip(-1, -inLength), atTip(-1, 0)],
    ...[atTip(-1, KAPPA * tip), atTip(-KAPPA, tip), atTip(0, tip)],
    ...[atTip(KAPPA, tip), atTip(1, KAPPA * tip), atTip(1, 0)],
    ...[atTip(1, -inLength), atRoot(1, outLength), atRoot(1, 0)],
    ...[atRoot(1, -KAPPA * root), atRoot(KAPPA, -root), atRoot(0, -root)],
    ...[atRoot(-KAPPA, -root), atRoot(-1, -KAPPA * root), atRoot(-1, 0)],
  ].flat()
}
