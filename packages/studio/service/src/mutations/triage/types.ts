import type {
  IssueLifecycle,
  triageActivity,
  triageState,
  WhiskersLifecycleBody,
} from '@code-whiskers/studio-domain'

export type TriageInput = typeof triageState.$inferInsert

/** `memoryNoteId`: the don't-flag note that came with a finding ignored on GitHub. */
export interface RecordedDecision {
  id: string
  memoryNoteId: string | null
}

/** `noteId`: the don't-flag note that stands with the dismissal, when it left one. */
export interface Dismissal {
  noteId: string | null
}

export type LifecycleDecision = Omit<WhiskersLifecycleBody, 'issueIds' | 'projectId' | 'restore'>

export interface IssueDecision {
  status: 'open' | 'resolved' | 'archived'
  resolveMode: string | null
  archiveMode: string | null
  archiveValue: string | null
}

/** An entry of an item's history, before it is known whose item it is. */
export type HistoryEntry = Pick<typeof triageActivity.$inferInsert, 'kind' | 'data'>

/** Whiskers refused a decision at `since` and is not asked again before `until`. */
export interface MirrorRest {
  since: Date
  until: Date
}

export interface MirrorGroup {
  projectId: string
  lifecycle: LifecycleDecision
  rows: MirrorRow[]
}

export interface IssueLifecycleResult {
  issues: IssueLifecycle[]
  /** False when whiskers could not take the write; studio's decision stands regardless. */
  mirrored: boolean
}

/** `away`: whiskers is, and nothing was deleted. `going`: something broke off, and the sweep goes on. */
export type IssueDeletion = 'forbidden' | 'away' | 'going' | 'gone'

export interface MirrorRow {
  id: string
  scope: string
  itemRef: string
  status: string
  resolveMode: string | null
  archiveMode: string | null
  archiveValue: string | null
  snoozedUntil: Date | null
  updatedAt: Date
}
