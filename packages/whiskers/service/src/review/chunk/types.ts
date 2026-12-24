/** `header` is everything git prints about a file before its first hunk. */
export type DiffSection = {
  header: string
  hunks: string[]
}

/** The numbers are where the line stands on each side, or would if that side had it. */
export type DiffLine = {
  text: string
  sign: ' ' | '+' | '-'
  oldLine: number
  newLine: number
}

export type DiffHunk = {
  heading: string
  lines: DiffLine[]
}

/** `isCut`: an added line was too long to show whole. */
export type SplitSection = {
  parts: string[]
  isCut: boolean
}

/** A changed file the plan leaves unread, whole or in part, and how many sections that is. */
export type UnreadPart = {
  file: string
  sections: number
}

export type ChunkPlan = {
  chunks: string[]
  unread: UnreadPart[]
}
