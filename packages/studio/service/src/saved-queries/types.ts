import type { savedQuery } from '@code-whiskers/studio-domain'

/** A view as one reader sees it: whose it is, never who else could be asked about. */
export type SavedQueryRecord = Omit<typeof savedQuery.$inferSelect, 'userId'> & {
  isMine: boolean
  ownerName: string
  /** The organization it is shared with. */
  organization: string | null
}

export type SavedQueryOutcome = 'done' | 'missing' | 'no-team' | 'not-a-member'
