import type { Octokit } from 'octokit'
import type { GithubProfile, SavedSnapshot } from '../mutations'

/** Asks GitHub as one person; the rest is who GitHub says that is. */
export interface SignedInGithub {
  octokit: Octokit
  accountId: number
  profile: GithubProfile
}

export interface SyncResult extends SavedSnapshot {
  skipped?: 'no-github-account'
}

export interface SyncOptions {
  /** Ask GitHub again instead of taking the worker's recent answer. */
  isFresh?: boolean
}
