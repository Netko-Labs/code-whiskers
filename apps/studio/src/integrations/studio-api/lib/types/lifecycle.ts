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

/** One scope per request: the bulk endpoint authorizes a single project at a time. */
export type IssueLifecycleInput = {
  scope: string
  issueIds: string[]
  status: 'unresolved' | 'resolved' | 'archived'
  resolve?: { mode: ResolveMode }
  archive?: ArchiveSpec
}

export type IssueLifecycle = z.infer<typeof issueLifecycleSchema>
export type IssueLifecycleResult = z.infer<typeof issueLifecycleResultSchema>
