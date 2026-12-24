import type { issueTable } from '@code-whiskers/whiskers-domain'

/** Two minutes in all: a studio deploy migrates and starts well within that. */
export const TRANSITION_RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000, 70_000]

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
