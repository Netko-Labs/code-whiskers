/** `content` is null for a file that applies and was not read. */
export type ConventionFile = {
  path: string
  content: string | null
}

/** A file the reviewer was not told, or only without these sections. */
export type LeftOut = {
  path: string
  sections: string[]
}

export type ConventionsContext = {
  text: string
  left: LeftOut[]
}
