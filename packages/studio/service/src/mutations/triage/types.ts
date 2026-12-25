import type {
  IssueLifecycle,
  triageActivity,
  WhiskersLifecycleBody,
} from '@code-whiskers/studio-domain'

export type LifecycleDecision = Omit<WhiskersLifecycleBody, 'issueIds' | 'projectId' | 'restore'>

export interface IssueDecision {
  status: 'open' | 'resolved' | 'archived'
  resolveMode: string | null
  archiveMode: string | null
  archiveValue: string | null
}

/** An entry of an item's history, before it is known whose item it is. */
export type HistoryEntry = Pick<typeof triageActivity.$inferInsert, 'kind' | 'data'>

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
