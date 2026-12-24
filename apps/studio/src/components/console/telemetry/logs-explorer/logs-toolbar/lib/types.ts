export type LogsQuery = {
  draft: string
  setDraft: (draft: string) => void
  /** Turns the typed `key:value` words into filters; there while there are any. */
  onEnter?: () => void
}
