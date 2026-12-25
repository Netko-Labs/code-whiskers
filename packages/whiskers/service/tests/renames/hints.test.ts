import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  setSystemTime,
  spyOn,
  test,
} from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  type InstallationWebhook,
  projectTable,
  pullRequestTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import * as access from '../../src/github-access/access'
import { createProject, updateProject } from '../../src/mutations'
import { hearNames, lookSoonAt } from '../../src/renames'
import { HINT_PAUSE_MS, PAGE_ANSWER_MS } from '../../src/renames/constants'
import { lookAtNames } from '../../src/renames/look'
import { accountsOnGithub, type GithubAccounts } from '../support/accounts'
import { addProject } from '../support/alerts'
import { eventually } from '../support/eventually'
import { lookIsOver } from '../support/look-is-over'
import { startFakeStudio } from '../support/studio'

const SHOP = 9001
const API = 9002
const GLOBEX = 9

const studio = startFakeStudio()
afterAll(() => studio.stop())
afterEach(async () => {
  setSystemTime()
  await lookIsOver()
})

let github: GithubAccounts
/** A new one for each test: an account is not looked at twice in half a minute. */
let acme = 100

const linkOf = async (id: string) =>
  (await db.select().from(projectTable).where(eq(projectTable.id, id)))[0]
const isLinkedTo = (id: string, repository: string) =>
  eventually(async () => expect((await linkOf(id))?.repository).toBe(repository))
/** As GitHub sends one: the account it is from, and the repository it is about. */
const webhook = (id: number, name: string, account: { id: number; login: string }) =>
  ({
    action: 'opened',
    installation: { id: account.id * 10 },
    repository: { id, name, owner: account },
  }) as InstallationWebhook

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  acme += 1
  github = accountsOnGithub()
  github.addAccount(acme, `acme-${acme}`)
  github.addAccount(GLOBEX, 'globex')
  github.create(SHOP, acme, 'shop')
  github.create(API, acme, 'api')
  spyOn(access, 'githubAsApp').mockImplementation(() => github.source)
  await addProject('1', `acme-${acme}/shop`)
  await addProject('2', `acme-${acme}/api`)
  await lookAtNames(github.source)
  github.requests.splice(0)
  studio.reset()
})

describe('a webhook that says a new name', () => {
  test('takes the project along at once', async () => {
    github.rename({ [SHOP]: 'store' })
    await hearNames(webhook(SHOP, 'store', { id: acme, login: `acme-${acme}` }))
    await isLinkedTo('1', `acme-${acme}/store`)
  })

  test('of the account takes all its projects along, whichever repository it is about', async () => {
    github.create(9003, acme, 'docs')
    github.renameAccount(acme, `acme-inc-${acme}`)
    await hearNames(webhook(9003, 'docs', { id: acme, login: `acme-inc-${acme}` }))
    await isLinkedTo('1', `acme-inc-${acme}/shop`)
    await isLinkedTo('2', `acme-inc-${acme}/api`)
  })

  test('of the account and nothing else, as GitHub sends one when it is renamed', async () => {
    github.renameAccount(acme, `acme-inc-${acme}`)
    await hearNames({
      action: 'renamed',
      installation: { id: acme * 10 },
      account: { id: acme, login: `acme-inc-${acme}` },
    })
    await isLinkedTo('1', `acme-inc-${acme}/shop`)
  })

  test('because the App was let into it somewhere else takes the project there', async () => {
    github.addAccount(acme + 500, 'initech')
    github.give(SHOP, acme + 500)
    await hearNames({
      action: 'added',
      installation: { id: 1, account: { id: acme + 500, login: 'initech' } },
      repositories_added: [{ id: SHOP, name: 'shop', full_name: 'initech/shop' }],
    })
    await isLinkedTo('1', 'initech/shop')
  })

  test('of nothing but another repository, which has the one of ours now, is enough', async () => {
    github.rename({ [SHOP]: 'store' })
    github.create(9003, acme, 'shop')
    await hearNames(webhook(9003, 'shop', { id: acme, login: `acme-${acme}` }))
    await isLinkedTo('1', `acme-${acme}/store`)
  })

  test('is passed on to studio where no project is linked and the reviews went along', async () => {
    github.create(9003, acme, 'docs')
    const pull = { owner: `acme-${acme}`, repo: 'docs', number: 7, repositoryId: 9003 }
    await db.insert(pullRequestTable).values(pull)
    github.rename({ 9003: 'manual' })
    await hearNames(webhook(9003, 'manual', { id: acme, login: `acme-${acme}` }))
    await db.update(pullRequestTable).set({ repo: 'manual' })
    await eventually(() =>
      expect(studio.posts).toEqual([
        {
          path: 'repositories/renamed',
          body: {
            accounts: [
              {
                id: acme,
                login: `acme-${acme}`,
                repositories: [
                  { id: SHOP, name: 'shop' },
                  { id: API, name: 'api' },
                  { id: 9003, name: 'manual' },
                ],
              },
            ],
          },
        },
      ]),
    )
  })
})

test('a repository in the place of one that is gone is looked into once', async () => {
  github.delete(SHOP)
  github.create(9010, acme, 'shop')
  const said = webhook(9010, 'shop', { id: acme, login: `acme-${acme}` })
  await hearNames(said)
  await eventually(() => expect(github.requests.at(-1)).toStartWith('GET /repos/'))
  github.requests.splice(0)
  setSystemTime(Date.now() + 2 * HINT_PAUSE_MS)
  await hearNames(said)
  await Bun.sleep(20)
  expect(github.requests).toEqual([])
  expect(await linkOf('1')).toMatchObject({ repository: `acme-${acme}/shop`, repositoryId: SHOP })
})

test('an account whose login changed is looked into once for what is gone from it', async () => {
  github.delete(SHOP)
  github.renameAccount(acme, `acme-inc-${acme}`)
  const said = webhook(API, 'api', { id: acme, login: `acme-inc-${acme}` })
  await hearNames(said)
  await isLinkedTo('2', `acme-inc-${acme}/api`)
  await Bun.sleep(50)
  github.requests.splice(0)
  setSystemTime(Date.now() + 2 * HINT_PAUSE_MS)
  await hearNames(said)
  await Bun.sleep(50)
  expect(github.requests).toEqual([])
})

test('a repository that the App may read again goes along like any other', async () => {
  await db.delete(projectTable).where(eq(projectTable.id, '2'))
  github.delete(SHOP)
  await lookAtNames(github.source)
  github.create(SHOP, acme, 'shop')
  await lookAtNames(github.source)
  github.renameAccount(acme, `acme-inc-${acme}`)
  await hearNames(webhook(API, 'api', { id: acme, login: `acme-inc-${acme}` }))
  await isLinkedTo('1', `acme-inc-${acme}/shop`)
})

test('a webhook that says what is known asks GitHub nothing', async () => {
  const account = { id: acme, login: `acme-${acme}` }
  await hearNames(webhook(SHOP, 'shop', account))
  await hearNames(webhook(9003, 'docs', account))
  await hearNames({ action: 'created', installation: { id: acme * 10 } })
  await Bun.sleep(20)
  expect(github.requests).toEqual([])
})

test('a late one, with the name from before, changes nothing', async () => {
  github.rename({ [SHOP]: 'store' })
  await lookAtNames(github.source)
  github.requests.splice(0)
  await hearNames(webhook(SHOP, 'shop', { id: acme, login: `acme-${acme}` }))
  await eventually(() => expect(github.requests).toHaveLength(3))
  await Bun.sleep(20)
  expect((await linkOf('1'))?.repository).toBe(`acme-${acme}/store`)
})

test('a hundred webhooks after a rename are one look, and one more for what came meanwhile', async () => {
  const waits = spyOn(globalThis, 'setTimeout')
  github.renameAccount(acme, `acme-inc-${acme}`)
  const said = webhook(SHOP, 'shop', { id: acme, login: `acme-inc-${acme}` })
  await Promise.all(Array.from({ length: 50 }, () => hearNames(said)))
  await isLinkedTo('2', `acme-inc-${acme}/api`)
  const late = webhook(SHOP, 'shop', { id: acme, login: `acme-${acme}` })
  await Promise.all(Array.from({ length: 50 }, () => hearNames(late)))
  await Bun.sleep(20)
  expect(github.requests).toHaveLength(3)
  const isHeld = (ms: number) => ms <= HINT_PAUSE_MS && ms > PAGE_ANSWER_MS
  expect(waits.mock.calls.filter(([, ms]) => isHeld(Number(ms)))).toHaveLength(1)
})

describe('studio’s sync came upon it first', () => {
  test('a new name', async () => {
    github.rename({ [SHOP]: 'store' })
    lookSoonAt(acme)
    await isLinkedTo('1', `acme-${acme}/store`)
  })

  test('a repository that left the account, which is looked for in the others at once', async () => {
    github.isWriting = true
    github.give(SHOP, GLOBEX)
    lookSoonAt(acme)
    await isLinkedTo('1', 'globex/shop')
  })
})

describe('a link somebody makes', () => {
  test('gets GitHub’s ids at once, and its name of today', async () => {
    github.create(9004, GLOBEX, 'site')
    const { id } = await createProject('site', 'Globex/Site')
    await eventually(async () => expect((await linkOf(id))?.repositoryId).toBe(9004))
    expect((await linkOf(id))?.repository).toBe('globex/site')
  })

  test('by a name from before leads on to the one of now', async () => {
    github.addAccount(acme + 600, `tyrell-${acme}`)
    github.create(9007, acme + 600, 'owl')
    github.rename({ 9007: 'eagle' })
    const { id } = await createProject('owl', `tyrell-${acme}/owl`)
    await isLinkedTo(id, `tyrell-${acme}/eagle`)
  })

  test('gets them anew where the same name is linked again', async () => {
    github.addAccount(acme + 700, `umbrella-${acme}`)
    github.create(9005, acme + 700, 'web')
    await updateProject('1', { repository: `umbrella-${acme}/web` })
    await eventually(async () => expect((await linkOf('1'))?.repositoryId).toBe(9005))
    github.delete(9005)
    github.create(9006, acme + 700, 'web')
    await updateProject('1', { repository: null })
    await updateProject('1', { repository: `umbrella-${acme}/web` })
    await lookAtNames(github.source)
    expect((await linkOf('1'))?.repositoryId).toBe(9006)
  })
})
