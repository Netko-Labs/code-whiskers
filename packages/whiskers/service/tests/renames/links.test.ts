import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  projectTable,
  pullRequestTable,
  releaseTable,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, eq } from 'drizzle-orm'
import { updateProject } from '../../src/mutations'
import * as realtime from '../../src/realtime'
import { lookAtNames } from '../../src/renames/look'
import { accountsOnGithub, type GithubAccounts } from '../support/accounts'
import { addProject, addReview } from '../support/alerts'
import { startFakeStudio } from '../support/studio'

const ACME = 5
const GLOBEX = 9
const SHOP = 9001
const API = 9002

const studio = startFakeStudio()
afterAll(() => studio.stop())
afterEach(() => mock.restore())

let github: GithubAccounts

const look = () => lookAtNames(github.source)
const links = async () =>
  Object.fromEntries(
    (await db.select().from(projectTable).orderBy(asc(projectTable.id))).map((project) => [
      project.id,
      project.repository,
    ]),
  )
const linkedAt = async (id = '1') =>
  (await db.select().from(projectTable).where(eq(projectTable.id, id)))[0]?.repositoryLinkedAt
const told = (path: string) => studio.posts.filter((post) => post.path === path)
const releaseOf = (projectId: string, repository: string) =>
  db.insert(releaseTable).values({ projectId, version: `web@${repository}`, repository })
const pullOf = (repositoryId: number, repo: string, number = 7) =>
  db.insert(pullRequestTable).values({ owner: 'acme', repo, number, repositoryId, title: repo })

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  github = accountsOnGithub()
  github.addAccount(ACME, 'acme')
  github.addAccount(GLOBEX, 'globex')
  github.create(SHOP, ACME, 'shop')
  github.create(API, ACME, 'api')
  await addProject('1', 'acme/shop')
})

describe('a repository that was renamed takes its projects along', () => {
  test('all of them, without a pull request, a webhook or anybody doing anything', async () => {
    await addProject('2', 'acme/shop')
    await addProject('3', 'acme/api')
    await addProject('4', null)
    await look()
    github.rename({ [SHOP]: 'store' })
    await look()
    expect(await links()).toEqual({ 1: 'acme/store', 2: 'acme/store', 3: 'acme/api', 4: null })
    expect(await linkedAt()).toBeNull()
    expect(told('projects/created')).toEqual([])
  })

  test('and studio hears what everything is called, whether it moved here or not', async () => {
    const acme = (shop: object) => ({
      id: ACME,
      login: 'acme',
      repositories: [
        { id: SHOP, ...shop },
        { id: API, name: 'api' },
      ],
    })
    const globex = { id: GLOBEX, login: 'globex', repositories: [] }
    await look()
    github.rename({ [SHOP]: 'store' })
    await look()
    await look()
    expect(studio.posts.map(({ body }) => body.accounts)).toEqual([
      [acme({ name: 'shop' }), globex],
      [acme({ name: 'store', was: 'acme/shop' }), globex],
      [acme({ name: 'store' }), globex],
    ])
  })

  test('and what was decided there is found by the name its reviews had, not the link', async () => {
    await pullOf(SHOP, 'shop')
    await look()
    await db.update(projectTable).set({ repository: 'acme/first', repositoryKnownAs: 'acme/first' })
    github.rename({ [SHOP]: 'store' })
    await look()
    expect(await links()).toEqual({ 1: 'acme/store' })
    expect(JSON.stringify(studio.posts.at(-1))).toContain('"was":"acme/shop"')
  })

  test('and every open console reads again what shows it, once', async () => {
    const announced = spyOn(realtime, 'announce')
    await look()
    expect(announced).not.toHaveBeenCalled()
    github.rename({ [SHOP]: 'store' })
    await look()
    await look()
    expect(announced.mock.calls.flat()).toEqual(['reviews', 'issues', 'logs', 'traces'])
  })

  test('with its releases, but not those of a repository it was linked to before', async () => {
    await releaseOf('1', 'Acme/Shop')
    await releaseOf('1', 'acme/monolith')
    await addProject('2', 'acme/api')
    await releaseOf('2', 'acme/shop')
    await look()
    github.rename({ [SHOP]: 'store' })
    await look()
    const releases = await db.select().from(releaseTable).orderBy(asc(releaseTable.version))
    expect(releases.map(({ version, repository }) => [version, repository])).toEqual([
      ['web@Acme/Shop', 'acme/store'],
      ['web@acme/monolith', 'acme/monolith'],
      ['web@acme/shop', 'acme/shop'],
    ])
  })

  test('when it was renamed again before anybody noticed', async () => {
    await look()
    github.rename({ [SHOP]: 'store' })
    github.rename({ [SHOP]: 'market' })
    await look()
    expect(await links()).toEqual({ 1: 'acme/market' })
  })

  test('when only the spelling is another', async () => {
    await look()
    github.rename({ [SHOP]: 'Shop' })
    await look()
    expect(await links()).toEqual({ 1: 'acme/Shop' })
  })

  test('when the name it had is another repository’s by now', async () => {
    await look()
    github.rename({ [SHOP]: 'store' })
    github.create(9003, ACME, 'shop')
    await look()
    expect(await links()).toEqual({ 1: 'acme/store' })
  })

  test('when two swapped their names, each with its reviews', async () => {
    await addProject('2', 'acme/api')
    await pullOf(SHOP, 'shop')
    await pullOf(API, 'api')
    await pullOf(API, 'api', 8)
    const [shops, apis] = [
      await addReview({ repo: 'shop', repositoryId: SHOP }),
      await addReview({ repo: 'api', repositoryId: API }),
    ]
    await look()
    github.rename({ [SHOP]: 'api', [API]: 'shop' })
    await look()
    expect(await links()).toEqual({ 1: 'acme/api', 2: 'acme/shop' })
    const reviews = await db.select().from(reviewTable)
    expect(Object.fromEntries(reviews.map(({ id, repo }) => [id, repo]))).toEqual({
      [shops]: 'api',
      [apis]: 'shop',
    })
    const pulls = await db.select().from(pullRequestTable).orderBy(asc(pullRequestTable.number))
    expect(pulls.map(({ title, repo, number }) => `${title} is ${repo}#${number}`).sort()).toEqual([
      'api is shop#7',
      'api is shop#8',
      'shop is api#7',
    ])
  })

  test('and one that nobody linked goes along too, or its reviews would be the other’s', async () => {
    await pullOf(API, 'api')
    await pullOf(SHOP, 'shop')
    await look()
    github.rename({ [API]: 'api-old' })
    github.rename({ [SHOP]: 'api' })
    await look()
    const pulls = await db.select().from(pullRequestTable)
    expect(pulls.map(({ title, repo }) => [title, repo]).sort()).toEqual([
      ['api', 'api-old'],
      ['shop', 'api'],
    ])
  })
})

describe('an account that was renamed', () => {
  test('takes the projects of all its repositories along, and they stay its own', async () => {
    await addProject('2', 'acme/api')
    await look()
    github.renameAccount(ACME, 'acme-inc')
    await look()
    expect(await links()).toEqual({ 1: 'acme-inc/shop', 2: 'acme-inc/api' })
    expect(await linkedAt()).toBeNull()
    expect(told('projects/created')).toEqual([])
  })

  test('does so when somebody else has its login by now, with a repository of that name', async () => {
    await look()
    github.renameAccount(ACME, 'acme-inc')
    github.addAccount(66, 'acme')
    github.create(9003, 66, 'shop', false)
    await look()
    expect(await links()).toEqual({ 1: 'acme-inc/shop' })
  })
})

describe('a repository that was given to another account', () => {
  test('takes its project there, as if somebody had linked it there', async () => {
    await look()
    github.give(SHOP, GLOBEX)
    await look()
    expect(await links()).toEqual({ 1: 'globex/shop' })
    expect(await linkedAt()).toBeInstanceOf(Date)
    expect(told('projects/created')).toMatchObject([
      { body: { projectId: '1', repository: 'globex/shop', previousRepository: 'acme/shop' } },
    ])
  })

  test('takes its reviews along, which are for the rules of that one from then on', async () => {
    await addReview({ repositoryId: SHOP, installationId: ACME * 10 })
    await look()
    github.give(SHOP, GLOBEX)
    await look()
    expect(await db.select().from(reviewTable)).toMatchObject([
      { owner: 'globex', repo: 'shop', installationId: GLOBEX * 10 },
    ])
  })
})

describe('a link from before GitHub’s ids were kept', () => {
  test('gets them by itself, and what a pull request had under that name counts most', async () => {
    await pullOf(SHOP, 'shop')
    github.rename({ [SHOP]: 'store' })
    github.create(9003, ACME, 'shop')
    await look()
    expect(await links()).toEqual({ 1: 'acme/store' })
  })

  test('is found where it was renamed before that', async () => {
    await addProject('2', 'acme/api')
    github.rename({ [API]: 'backend' })
    github.renameAccount(ACME, 'acme-inc')
    await look()
    expect(await links()).toEqual({ 1: 'acme-inc/shop', 2: 'acme-inc/backend' })
  })
})

test('a link somebody changed is a link to what they said, whatever was known of the last one', async () => {
  await look()
  await updateProject('1', { repository: 'acme/api' })
  await look()
  expect(await links()).toEqual({ 1: 'acme/api' })
  // A worker from before ids were kept changes only the name.
  await db.update(projectTable).set({ repository: 'acme/shop' })
  await look()
  expect(await links()).toEqual({ 1: 'acme/shop' })
  github.rename({ [SHOP]: 'store', [API]: 'backend' })
  await look()
  expect(await links()).toEqual({ 1: 'acme/store' })
})

test('a link somebody changes during a look stays what they made it', async () => {
  await look()
  github.rename({ [SHOP]: 'store' })
  studio.meanwhile = async () => void (await updateProject('1', { repository: 'acme/api' }))
  await look()
  expect(await links()).toEqual({ 1: 'acme/api' })
})
