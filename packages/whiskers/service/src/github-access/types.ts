import type { Octokit } from 'octokit'

export interface AccessOrganization {
  installationId: number
  /** GitHub's id for the account. Logins change hands; this does not. */
  accountId: number
  login: string
  name: string | null
  avatarUrl: string | null
  accountType: 'Organization' | 'User'
}

export interface AccessRepository {
  id: number
  installationId: number
  owner: string
  name: string
  isPrivate: boolean
  language: string | null
  defaultBranch: string | null
  pushedAt: string | null
}

/** Every repository an installation holds, whether or not the user in question reaches it. */
export interface InstalledRepositories {
  installationId: number
  repositoryIds: number[]
}

export interface AccessSnapshot {
  organizations: AccessOrganization[]
  repositories: AccessRepository[]
  installed: InstalledRepositories[]
  /** GitHub failed on these, so the answer says nothing about this user's access to them. */
  unreadInstallationIds: number[]
  /** GitHub answered every question this took. */
  isComplete: boolean
}

export interface RecentAnswer {
  at: number
  value: AccessSnapshot
  installationsAsked: number
}

export type Reach = 'reached' | 'none' | 'unknown'

type Apps = Octokit['rest']['apps']

export type InstalledRepository = Awaited<
  ReturnType<Apps['listReposAccessibleToInstallation']>
>['data']['repositories'][number]

export type Installation = Awaited<ReturnType<Apps['listInstallations']>>['data'][number]

/** The App's own view of GitHub, behind a seam so the rules can be tested without it. */
export interface InstallationSource {
  installations: () => Promise<Installation[]>
  octokitFor: (installationId: number) => Promise<Octokit>
}

export interface InstallationReading {
  installed: InstalledRepository[]
  reached: InstalledRepository[]
  isComplete: boolean
}

/** One webhook in GitHub's list of what it sent, and what this worker said to it. */
export interface AnsweredDelivery {
  deliveredAt: number
  statusCode: number
}
