import { type CatExpressionName, type Face as DrawnFace, FACES } from '@code-whiskers/ui/brand'

const numbersIn = (path = '') => (path.match(/-?[\d.]+/g) ?? []).map(Number)

/** Where each part starts in a shape. */
export const EARS = [0, 52] as const
export const HEAD = 104
export const EYES = [118, 144] as const
export const NOSE = 170
export const WHISKERS = [196, 234, 272, 310] as const
export const CHIN = 348
export const BROWS = [362, 370] as const
export const BROW_OPACITY = 378
export const SHAPE_LENGTH = 380

const shapeOf = ({ ears, head, eyes, nose, whiskers, chin, brows }: DrawnFace): number[] => {
  // A mood without brows keeps them where they would be, unseen
  const { left, right } = { ...FACES.reviewing.brows, ...brows }
  const paths = [ears.left.d, ears.right.d, head, eyes.left.d, eyes.right.d, nose]
  return [
    ...[...paths, ...whiskers.left.d, ...whiskers.right.d, chin, left, right].flatMap(numbersIn),
    brows.left ? 1 : 0,
    brows.right ? 1 : 0,
  ]
}

/** Every mood has the same curves in the same order, so any face can turn into any other. */
export const SHAPES = Object.fromEntries(
  Object.entries(FACES).map(([mood, face]) => [mood, shapeOf(face)]),
) as Record<CatExpressionName, number[]>
