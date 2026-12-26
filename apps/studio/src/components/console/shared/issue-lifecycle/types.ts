import type { InfiniteData, QueryKey } from '@tanstack/react-query'
import type { IssueLifecycleInput, Member, ResolveMode } from '@/integrations/studio-api'
import type { WhiskersIssue, WhiskersIssueDetail, WhiskersIssuePage } from '@/integrations/whiskers'

export type ArchiveChoice =
  | { kind: 'forever' }
  | { kind: 'for'; ms: number }
  | { kind: 'events'; count: number }
  | { kind: 'users'; count: number }

export type LifecycleAction =
  | { kind: 'resolve'; mode: ResolveMode }
  | { kind: 'archive'; choice: ArchiveChoice }
  | { kind: 'unresolve' }

export type LifecycleBody = Omit<IssueLifecycleInput, 'scope' | 'issueIds'>

export type Assignment = {
  issue: Pick<WhiskersIssue, 'id' | 'projectId' | 'title'>
  assigneeUserId: string | null
}

export type AssignRequest = {
  scope: string
  issueIds: string[]
  assigneeUserId: string | null
}

export type ArchiveOption = {
  id: string
  label: string
  choice: ArchiveChoice
}

export type ArchiveGroup = {
  label: string
  options: ArchiveOption[]
}

export type ResolveOption = {
  mode: ResolveMode
  label: string
  keys: string[]
}

export type ChangeFailure = {
  /** All it was asked for. */
  issues: Pick<WhiskersIssue, 'title'>[]
  failed: number
  error: unknown
}

export type IssueCacheSnapshot = [
  QueryKey,
  InfiniteData<WhiskersIssuePage> | WhiskersIssueDetail | undefined,
][]

/** Both answer with the ids of what was refused, once that stands as it did before. */
export type IssueLifecycleApi = {
  apply: (issues: WhiskersIssue[], action: LifecycleAction) => Promise<string[]>
  assign: (issues: WhiskersIssue[], member: Member | null) => Promise<string[]>
}
