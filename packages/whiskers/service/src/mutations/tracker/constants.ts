import type { issueTable } from '@code-whiskers/whiskers-domain'

/** What studio's side of the transition takes. */
export const MAX_TRANSITION_TITLE = 500

/** Back to unresolved: whatever resolve or archive condition held is spent. */
export const REOPENED = {
  status: 'unresolved',
  resolvedInRelease: null,
  resolvedAt: null,
  archivedUntil: null,
  archiveUntilEvents: null,
  archiveUntilUsers: null,
} as const satisfies Partial<typeof issueTable.$inferInsert>
