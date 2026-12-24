export type Degrees = number

export type LoopCorner = 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left'

/** Which way a corner lies from the middle of the ring; y grows downwards. */
export type CornerDirection = {
  x: -1 | 1
  y: -1 | 1
}

/** What stands in one corner of the ring: a few words and the evidence under them. */
export type LoopNoteText = {
  corner: LoopCorner
  label: string
  title: string
  /** Where in the code, when the evidence is about one place. */
  place?: string
  evidence: string
}

/** One push: the brush stroke it paints, and what its review said where the stroke ends. */
export type LoopRound = LoopNoteText & {
  arc: [from: Degrees, to: Degrees]
  weight: [from: number, to: number]
}

export type LoopNoteProps = {
  note: LoopNoteText
  /** Its turn: the pull request is 0, then the rounds. */
  order: number
}

export type LoopStrokeProps = {
  round: LoopRound
  index: number
}
