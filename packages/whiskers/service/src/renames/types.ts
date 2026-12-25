import type { GithubRepository } from '@code-whiskers/whiskers-domain'

/** An account the App is installed on. */
export interface Home {
  installationId: number
  accountId: number
  login: string
}

/** An account by GitHub's id, or by the login it has now. */
export type Account = number | string

/** A name that something here goes by, and GitHub's ids behind it where they are known. */
export interface KnownName {
  slug: string
  id: number | null
  ownerId: number | null
}

/** The repository a project is linked to. */
export interface ProjectLink extends KnownName {
  projectId: string
  projectName: string
}

/** What GitHub calls the repositories it was asked about. */
export interface Names {
  byId: Map<number, GithubRepository>
  /** Also by a name it went by before, in lower case. */
  byName: Map<string, GithubRepository>
}

/**
 * As studio is told of an account: its login of today, and what is called how in it. `was` is what
 * a repository goes by here until then, for one that studio dropped with the account it left.
 */
export interface NamedAccount {
  id: number
  login: string
  repositories: { id: number; name: string; was?: string }[]
}

/** A name we have, and the repository behind it as GitHub calls it now. */
export interface Found<T extends KnownName = KnownName> {
  known: T
  today: GithubRepository
}

/**
 * GitHub's word on whether a name is one of a project's repository. `unsaid` when it did not
 * answer, `crowded` when it was asked too often to be asked again.
 */
export type NameWord =
  | { is: 'own' }
  | { is: 'another' }
  | { is: 'unsaid' | 'crowded'; waitSeconds: number }

export interface PartialAnswer {
  data?: Record<string, unknown> | null
  errors?: { type?: string; path?: (string | number)[] }[]
}
