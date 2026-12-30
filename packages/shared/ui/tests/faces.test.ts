import { expect, test } from 'bun:test'
import { FACE_MOTIONS, FACES } from '../src/brand'

const numbers = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number)
const pathsOf = (face: (typeof FACES)['idle']) => [
  face.ears.left.d,
  face.ears.right.d,
  face.head,
  face.eyes.left.d,
  face.eyes.right.d,
  face.nose,
  ...face.whiskers.left.d,
  ...face.whiskers.right.d,
  face.chin,
  ...Object.values(face.brows),
]

test('every mood is drawn inside its square', () => {
  for (const [name, face] of Object.entries(FACES)) {
    const outside = pathsOf(face)
      .flatMap(numbers)
      .filter((n) => !(n >= 0 && n <= 1024))
    expect({ name, outside }).toEqual({ name, outside: [] })
  }
})

test('no two moods share a face', () => {
  const drawn = Object.values(FACES).map((face) => pathsOf(face).join())
  expect(new Set(drawn).size).toBe(drawn.length)
})

test('every step of a motion has its time, and a loop ends where it starts', () => {
  const specs = Object.values(FACE_MOTIONS).flatMap(({ face, ears, eyes, whiskers }) =>
    [face, ears?.left, ears?.right, eyes, whiskers].flatMap((spec) => spec ?? []),
  )
  for (const { values, keyTimes } of specs) {
    const steps = values.split(';')
    expect(steps.at(-1)).toBe(steps[0])
    if (keyTimes) expect(keyTimes.split(';')).toHaveLength(steps.length)
  }
})
