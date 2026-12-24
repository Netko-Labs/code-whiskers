import type { SavedSnapshot } from '../mutations'

export interface SyncResult extends SavedSnapshot {
  skipped?: 'no-github-account'
}

export interface SyncOptions {
  /** Ask GitHub again instead of taking the worker's recent answer. */
  isFresh?: boolean
}
