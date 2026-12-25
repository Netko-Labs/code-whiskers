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

/**
 * What a question or a fix is about: files known by name, and the words it was asked with.
 * `unreviewed` are the paths the repository lists as not reviewed.
 */
export type AskedAbout = {
  files: readonly string[]
  text: string
  unreviewed: readonly string[]
}

export type ChangedFile = {
  path: string
  section: string
  /** Its line in the list of changed files. */
  entry: string
  relevance: number
  isNamed: boolean
  /** GitHub sent its changed lines. */
  isSent: boolean
  /** The review reads it as well. */
  isReviewed: boolean
}

/** The text each file is shown with. */
export type ShownFiles = {
  whole: Map<ChangedFile, string>
  inPart: Map<ChangedFile, string>
}

/** What a prompt shows of a pull request. */
export type ShownChanges = {
  text: string
  /** For whoever reads the answer: which files it does not cover. Empty when it covers all. */
  note: string
  /** The files that are not shown whole. */
  leftOut: string[]
}
