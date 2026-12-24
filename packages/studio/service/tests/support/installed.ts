import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { saveGithubSnapshot } from '../../src/mutations'
import type { GithubSnapshot } from '../../src/mutations/github/types'
import { getInstallations } from '../../src/queries'

export type Installed = {
  id: number
  accountId: number
  login: string
  type: 'User' | 'Organization'
}

export const NETKO: Installed = { id: 1, accountId: 901, login: 'netko', type: 'Organization' }
export const PERSONAL: Installed = { id: 2, accountId: 902, login: 'juan', type: 'User' }
export const STRANGER: Installed = { id: 7, accountId: 907, login: 'mallory', type: 'User' }

/** What GitHub answers for someone who belongs to these installations, one repository on each. */
const belongsTo = (...installed: Installed[]): GithubSnapshot => ({
  organizations: installed.map(({ id, accountId, login, type }) => ({
    installationId: id,
    accountId,
    login,
    accountType: type,
  })),
  repositories: installed.map(({ id, accountId, login }) => ({
    id: accountId * 10,
    installationId: id,
    owner: login,
    name: 'api',
  })),
  installed: installed.map(({ id, accountId }) => ({
    installationId: id,
    repositoryIds: [accountId * 10],
  })),
  unreadInstallationIds: [],
})

export const webhookFrom = (
  { id, accountId, login, type }: Installed,
  installedBy: string | null,
) => ({
  installationId: id,
  account: { id: accountId, login, avatarUrl: null, type },
  installedBy,
})

export const signsIn = async (id: string, ...installed: Installed[]) => {
  await db
    .insert(user)
    .values({ id, name: id, email: `${id}@netko.test`, githubLogin: id })
    .onConflictDoNothing()
  return await saveGithubSnapshot(id, belongsTo(...installed))
}

/** As Settings → GitHub lists it for juan. */
export const statusOf = async (id: number) =>
  (await getInstallations('juan')).filter((i) => i.installationId === id).map((i) => i.status)
