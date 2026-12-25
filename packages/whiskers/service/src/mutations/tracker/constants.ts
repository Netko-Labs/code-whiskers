import { issueTable } from '@code-whiskers/whiskers-domain'
import { sql } from 'drizzle-orm'
import { MAX_KEY_BYTES } from '../../tracker'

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

/**
 * What an issue is filed under while its events go: no event finds it there, and no decision. An SDK
 * may name any key it likes, but none is stored that is as long as this one.
 */
export const DELETED_FINGERPRINT = sql<string>`rpad('deleted:' || ${issueTable.id}, ${sql.raw(`${MAX_KEY_BYTES + 1}`)})`

/** What it says of itself in that time. Studio is not told that this one came back. */
export const EMPTIED = {
  title: 'Deleted issue',
  culprit: null,
  status: 'archived',
  regressedAt: null,
  unarchivedAt: null,
} as const satisfies Partial<typeof issueTable.$inferInsert>
