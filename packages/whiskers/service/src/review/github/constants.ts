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
export const PERMISSION_TTL_MS = 10 * 60 * 1000
export const PERMISSION_CACHE_CAP = 2_000
