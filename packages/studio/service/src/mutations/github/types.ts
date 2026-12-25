import type { organization, repository } from '@code-whiskers/studio-domain'
import type { db } from '@code-whiskers/studio-repository'

export type OrganizationInput = typeof organization.$inferInsert
export type RepositoryInput = typeof repository.$inferInsert
/** `was`: `owner/name` as the worker had it, for one whose row went with the account it left. */
export type NamedRepository = RepositoryInput & { was?: string }

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export interface GithubProfile {
  login: string
  /** Null for someone who never gave GitHub a name; their login stands in for it. */
  name: string | null
  avatarUrl: string
}

export interface GithubSnapshot {
  organizations: OrganizationInput[]
  repositories: RepositoryInput[]
  /**
   * Every repository an installation holds, for those where that is known. The repositories above
   * are one person's view, which says nothing about the ones they cannot see.
   */
  installed: { installationId: number; repositoryIds: number[] }[]
  /** Installations GitHub would not answer for: nothing about them may change. */
  unreadInstallationIds: number[]
}

export interface SavedSnapshot {
  organizations: number
  repositories: number
  /** Logins of installations this user belongs to that wait for a member's approval. */
  waiting: string[]
}
