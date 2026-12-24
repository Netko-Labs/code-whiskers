import type { ReactNode } from 'react'
import type {
  WhiskersProject,
  WhiskersReleaseCommit,
  WhiskersReviewVerdict,
  WhiskersSuspectCommit,
} from '@/integrations/whiskers'

export type DeploySnippetProps = {
  project: WhiskersProject
  className?: string
}

export type CommitRowProps = {
  commit: WhiskersReleaseCommit | WhiskersSuspectCommit
  repository: string | null
  /** Why it is here, after who and which pull request. */
  children?: ReactNode
}

export type ReviewVerdictProps = {
  review: WhiskersReviewVerdict
}

export type SuspectCommitsProps = {
  issueId: string
  projectId: string
}
