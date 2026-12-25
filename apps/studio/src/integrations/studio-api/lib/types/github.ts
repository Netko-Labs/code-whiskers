import type { z } from 'zod'
import type { organizationSchema, repositorySchema, syncResultSchema } from '../schemas'

export type Organization = z.infer<typeof organizationSchema>
export type Repository = z.infer<typeof repositorySchema>
export type SyncResult = z.infer<typeof syncResultSchema>

/** What a person decides about a repository; the rest is GitHub's. */
export type RepositoryChange = Partial<
  Pick<
    Repository,
    'isWatched' | 'isAgentMergeAllowed' | 'isDocsOnlySkipped' | 'docsPaths' | 'unreviewedPaths'
  >
>
