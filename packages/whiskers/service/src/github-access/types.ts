import type { Octokit } from 'octokit'

export interface AccessOrganization {
  installationId: number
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

export interface AccessSnapshot {
  organizations: AccessOrganization[]
  repositories: AccessRepository[]
  /** Read whole: whatever is missing from these is really gone. */
  listedInstallationIds: number[]
  /** GitHub failed on these, so the answer says nothing about this user's access to them. */
  unreadInstallationIds: number[]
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
  repositories: InstalledRepository[]
  isWhole: boolean
}
