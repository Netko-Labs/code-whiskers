import type { z } from 'zod'
import type {
  ARCHIVE_MODES,
  issueLifecycleResultSchema,
  issueLifecycleSchema,
  RESOLVE_MODES,
} from '../schemas'

export type ResolveMode = (typeof RESOLVE_MODES)[number]
export type ArchiveMode = (typeof ARCHIVE_MODES)[number]
export type ArchiveSpec =
  | { mode: 'forever' }
  | { mode: 'until'; until: string }
  | { mode: 'events'; count: number }
  | { mode: 'users'; count: number }

/** What a decision held for one issue; whiskers puts it back instead of deciding again now. */
export type IssueRestoreSpec = {
  issueId: string
  resolvedAt: string | null
  resolvedInRelease: string | null
  archiveUntilEvents: number | null
  archiveUntilUsers: number | null
}

/** One scope per request: the bulk endpoint authorizes a single project at a time. */
export type IssueLifecycleInput = {
  scope: string
  issueIds: string[]
  status: 'unresolved' | 'resolved' | 'archived'
  resolve?: { mode: ResolveMode }
  archive?: ArchiveSpec
  restore?: IssueRestoreSpec[]
}

export type IssueLifecycle = z.infer<typeof issueLifecycleSchema>
export type IssueLifecycleResult = z.infer<typeof issueLifecycleResultSchema>
