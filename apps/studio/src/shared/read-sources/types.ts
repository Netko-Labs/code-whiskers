export type Source = {
  /** From the folder that was read. */
  path: string
  text: string
}

export type SourceOptions = {
  /** Which files of the folder, as a glob. */
  files?: string
  hasTests?: boolean
}
