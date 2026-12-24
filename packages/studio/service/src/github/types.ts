export interface SyncResult {
  organizations: number
  repositories: number
  skipped?: 'no-github-account'
}

export interface SyncOptions {
  /** Ask GitHub again instead of taking the worker's recent answer. */
  isFresh?: boolean
}
