import type { organization, repository } from '@code-whiskers/studio-domain'

export type Organization = typeof organization.$inferSelect
export type Repository = typeof repository.$inferSelect
export type RepositoryReviewSettings = Pick<
  Repository,
  'isWatched' | 'isDocsOnlySkipped' | 'docsPaths' | 'unreviewedPaths'
>
