import type { CornerDirection, LoopCorner, LoopNoteText, LoopRound } from './types'

export const CORNERS: Record<LoopCorner, CornerDirection> = {
  'top-left': { x: -1, y: -1 },
  'top-right': { x: 1, y: -1 },
  'bottom-right': { x: 1, y: 1 },
  'bottom-left': { x: -1, y: 1 },
}

export const PULL_REQUEST: LoopNoteText = {
  corner: 'top-left',
  label: 'An example',
  title: 'One pull request',
  evidence: 'Fix checkout totals',
}

/**
 * Degrees run clockwise from three o'clock. The first stroke starts where the mark's ring does,
 * each one starts over the end of the last, and together they thin the way the mark's ring thins.
 */
export const ROUNDS: LoopRound[] = [
  {
    corner: 'top-right',
    label: 'Round 1',
    title: 'Two blockers',
    place: 'cart.ts:118',
    evidence: 'throws on an empty cart',
    arc: [172, 299],
    weight: [92, 34],
  },
  {
    corner: 'bottom-right',
    label: 'Round 2',
    title: 'One blocker left',
    place: 'tax.ts:42',
    evidence: 'still rounds twice',
    arc: [293, 418],
    weight: [76, 26],
  },
  {
    corner: 'bottom-left',
    label: 'Round 3',
    title: 'Ready to merge',
    place: 'tax.ts:42',
    evidence: 'rounds once',
    arc: [412, 531],
    weight: [62, 14],
  },
]
