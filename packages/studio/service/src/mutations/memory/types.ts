import type { MemoryLearn, memoryActivity, memoryNote } from '@code-whiskers/studio-domain'
import type { Transaction } from '../github'

export type Executor = Pick<Transaction, 'insert' | 'select'>

export type Note = typeof memoryNote.$inferSelect

export type Action = (typeof memoryActivity.$inferSelect)['action']

/** What an undo writes back over a note that is still there. */
type NoteContent = Pick<
  Note,
  | 'id'
  | 'installationId'
  | 'repositoryId'
  | 'kind'
  | 'body'
  | 'paths'
  | 'source'
  | 'sourceUrl'
  | 'authorUserId'
  | 'authorLabel'
  | 'status'
>

/**
 * A note as the activity log stores it, enough to put it back exactly. Its history is read only
 * when a deleted note comes back, and entries from before it was kept have none.
 */
export type NoteSnapshot = NoteContent & {
  uses?: number
  lastUsedAt?: string | null
  createdAt?: string
}

/** What became of the findings a note came from: they are dismissed while it stands. */
export type MovedFindings = { status: 'open' | 'dismissed'; count: number }

/** `findings` is null when the change left them as they were, or the note came from none. */
export interface MemoryChange {
  /** What `undoMemoryActivity` takes to put the note back; null when nothing changed. */
  activityId: string | null
  findings: MovedFindings | null
}

export type UndoOutcome = 'done' | 'missing' | 'already-undone' | 'note-gone' | 'repository-gone'

export type MemoryUndo = Pick<MemoryChange, 'findings'> & { outcome: UndoOutcome }

export interface Actor {
  userId?: string
  label?: string
}

/** What an `ignore` on GitHub teaches: `body` is the finding's title and, when one was given, why. */
export type Lesson = Pick<MemoryLearn, 'body' | 'sourceUrl'> & { title: string }
