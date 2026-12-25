export type PathParts = {
  directory: string
  name: string
}

export type FilePathProps = {
  file: string
  line?: number | null
  /** Wraps between its parts instead of giving up folders: where it is what the reader came for. */
  isWhole?: boolean
  className?: string
}
