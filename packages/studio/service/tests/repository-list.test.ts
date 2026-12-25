import { beforeEach, describe, expect, test } from 'bun:test'
import { DEFAULT_DOCS_PATHS, repository, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { saveGithubSnapshot, setRepositoryWatched } from '../src/mutations'
import { findRepositoryBySlug, getRepositoriesForUser, getRepositoryWatch } from '../src/queries'

const REPOSITORIES = 260

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db
    .insert(user)
    .values({ id: 'mina', name: 'Mina', email: 'mina@acme.test', githubLogin: 'mina' })
  await saveGithubSnapshot('mina', {
    organizations: [
      { installationId: 1, accountId: 900, login: 'acme', accountType: 'Organization' as const },
    ],
    repositories: Array.from({ length: REPOSITORIES }, (_, index) => ({
      id: index + 1,
      installationId: 1,
      owner: 'acme',
      name: `service-${index + 1}`,
    })),
    installed: [
      {
        installationId: 1,
        repositoryIds: Array.from({ length: REPOSITORIES }, (_, index) => index + 1),
      },
    ],
    unreadInstallationIds: [],
  })
})

describe('the repositories of a person', () => {
  test('are all of them, however many the organization has', async () => {
    expect(await getRepositoriesForUser('mina')).toHaveLength(REPOSITORIES)
  })

  test('skip docs by the same paths the reviewer falls back to, until somebody edits them', async () => {
    expect((await getRepositoryWatch('acme/service-1'))?.docsPaths).toEqual([...DEFAULT_DOCS_PATHS])
    const docsPaths = ['handbook/**', '*.mdx']
    expect(await setRepositoryWatched('mina', 1, { docsPaths })).toBe(true)
    expect((await getRepositoryWatch('acme/service-1'))?.docsPaths).toEqual(docsPaths)
    expect(await db.$count(repository)).toBe(REPOSITORIES)
  })

  test('have all of their files reviewed until somebody who belongs there says otherwise', async () => {
    const unreviewed = async () => (await getRepositoryWatch('acme/service-1'))?.unreviewedPaths
    expect(await unreviewed()).toEqual([])
    const unreviewedPaths = ['data/**', '!data/rules.ts']
    expect(await setRepositoryWatched('stranger', 1, { unreviewedPaths })).toBe(false)
    expect(await unreviewed()).toEqual([])
    expect(await setRepositoryWatched('mina', 1, { unreviewedPaths })).toBe(true)
    expect(await unreviewed()).toEqual(unreviewedPaths)
    expect((await getRepositoryWatch('acme/service-2'))?.unreviewedPaths).toEqual([])
    const [seen] = (await getRepositoriesForUser('mina')).filter(({ id }) => id === 1)
    expect(seen).toMatchObject({ unreviewedPaths, docsPaths: [...DEFAULT_DOCS_PATHS] })
  })

  test('are found in whatever case somebody writes them, and keep the one GitHub has', async () => {
    const known = { id: 999, installationId: 1, owner: 'Acme', name: 'Storefront' }
    await db.insert(repository).values(known)
    for (const slug of ['Acme/Storefront', 'acme/storefront', 'ACME/STOREFRONT']) {
      expect(await findRepositoryBySlug(slug)).toEqual(known)
      expect(await getRepositoryWatch(slug)).not.toBeNull()
    }
    expect(await findRepositoryBySlug('acme/store')).toBeNull()
  })
})
