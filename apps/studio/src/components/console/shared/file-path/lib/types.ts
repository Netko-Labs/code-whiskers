export type PathParts = {
  directory: string
  name: string
}

export type PathTextProps = {
  path: string
}

export type FilePathProps = {
  file: string
  line?: number | null
  /** Folds after a folder instead of giving folders up: where it is what the reader came for. */
  isWhole?: boolean
  className?: string
}
