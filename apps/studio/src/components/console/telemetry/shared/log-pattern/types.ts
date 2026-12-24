export type PatternPart = {
  text: string
  isVariable: boolean
}

export type PatternLines = {
  service: string
  pattern: string
  /** A line of this pattern, as it was written. */
  sample?: string
}
