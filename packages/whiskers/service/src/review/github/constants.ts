import { HOUR_MS, MINUTE_MS } from '../../shared/time'

export const VERDICT_EVENT = {
  approve: 'APPROVE',
  request_changes: 'REQUEST_CHANGES',
  comment: 'COMMENT',
} as const

/** GitHub's word that an author belongs to the repository or its organization. */
export const INSIDER_ASSOCIATIONS: ReadonlySet<string> = new Set([
  'OWNER',
  'MEMBER',
  'COLLABORATOR',
])
export const WRITE_PERMISSIONS: ReadonlySet<string> = new Set(['admin', 'maintain', 'write'])
export const PERMISSION_TTL_MS = 10 * MINUTE_MS
export const PERMISSION_CACHE_CAP = 2_000

/** GitHub is asked again now and then: it also says which events the App is sent. */
export const INSTALLATION_CACHE_MS = HOUR_MS
/** A repository that answers 404 may be under another installation, unless that was just checked. */
export const RECONFIRMED_AFTER_MS = MINUTE_MS
/**
 * What these make is ours, so the name GitHub's answer carries is the App's own. Any other write may
 * be answered with whoever opened the pull request or wrote the comment, and that can be an App too.
 */
export const SIGNED_WRITES: ReadonlySet<string> = new Set([
  'POST /repos/{owner}/{repo}/check-runs',
  'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
  'POST /repos/{owner}/{repo}/issues/comments/{comment_id}/reactions',
  'POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews',
  'POST /repos/{owner}/{repo}/pulls/{pull_number}/comments/{comment_id}/replies',
  'POST /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions',
])
/** The share of an installation's hour that looking around never touches. */
export const QUOTA_RESERVE = 0.2
/** What GitHub tells who writes faster than it wants. */
export const TOO_FAST = /secondary rate limit|submitted too quickly/i
export const MAX_KEPT_ANSWERS = 1_000
