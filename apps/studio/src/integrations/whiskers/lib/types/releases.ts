import type { z } from 'zod'
import type {
  COMMIT_STATUSES,
  RELEASE_ISSUE_LISTS,
  whiskersDeployEntrySchema,
  whiskersDeployPageSchema,
  whiskersDeploySchema,
  whiskersReleaseCommitSchema,
  whiskersReleaseDetailSchema,
  whiskersReleaseEnvironmentSchema,
  whiskersReleasePageSchema,
  whiskersReleaseSchema,
  whiskersReviewVerdictSchema,
  whiskersSuspectCommitSchema,
  whiskersSuspectCommitsSchema,
} from '../schemas'
import type { ProjectScope } from './projects'

export type WhiskersRelease = z.infer<typeof whiskersReleaseSchema>
export type WhiskersReleasePage = z.infer<typeof whiskersReleasePageSchema>
export type WhiskersReleaseEnvironment = z.infer<typeof whiskersReleaseEnvironmentSchema>
export type WhiskersDeploy = z.infer<typeof whiskersDeploySchema>
export type WhiskersDeployEntry = z.infer<typeof whiskersDeployEntrySchema>
export type WhiskersDeployPage = z.infer<typeof whiskersDeployPageSchema>
export type WhiskersReleaseDetail = z.infer<typeof whiskersReleaseDetailSchema>
export type WhiskersReleaseCommit = z.infer<typeof whiskersReleaseCommitSchema>
export type WhiskersSuspectCommit = z.infer<typeof whiskersSuspectCommitSchema>
export type WhiskersSuspectCommits = z.infer<typeof whiskersSuspectCommitsSchema>
export type WhiskersReviewVerdict = z.infer<typeof whiskersReviewVerdictSchema>
export type CommitStatus = (typeof COMMIT_STATUSES)[number]
export type ReleaseIssueList = (typeof RELEASE_ISSUE_LISTS)[number]

export type ReleaseListParams = {
  projectIds?: ProjectScope
  /** Several are separated by commas. */
  environment?: string
  /** Part of a version, or of the commit it was built from. */
  q?: string
  /** Only releases that left something they brought, or brought back, unresolved. */
  isOpenOnly?: boolean
}

/** What names a release: versions repeat across projects. */
export type ReleaseKey = { projectId: string; version: string }

/** One cursor-paged list, for a `useInfiniteQuery` that may start from a page it already has. */
export type CursorPages<TPage> = {
  queryKey: readonly unknown[]
  queryFn: (context: { pageParam: string | null }) => Promise<TPage>
}
