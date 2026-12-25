import type { SyncResult } from './types'

/** Why GitHub was not asked at all: ends a sentence like "Not synced: …". */
export const SKIPPED_SYNC_REASONS: Record<NonNullable<SyncResult['skipped']>, string> = {
  'no-github-account': 'GitHub no longer knows this sign-in. Sign out and sign in again.',
}
