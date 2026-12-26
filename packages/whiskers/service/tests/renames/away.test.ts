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
import { projectTable, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc } from 'drizzle-orm'
import { PAGE_ANSWER_MS } from '../../src/renames/constants'
import { lookAtNames } from '../../src/renames/look'
import { dropStudioCache } from '../../src/shared/studio'
import { accountsOnGithub, type GithubAccounts } from '../support/accounts'
import { addProject } from '../support/alerts'
import { startFakeStudio } from '../support/studio'

const ACME = 5
const GLOBEX = 9
const SHOP = 9001
const HOUR = 3_600_000

const studio = startFakeStudio()
afterAll(() => studio.stop())
afterEach(() => setSystemTime())

let github: GithubAccounts

const look = () => lookAtNames(github.source)
const links = async () =>
  (await db.select().from(projectTable).orderBy(asc(projectTable.id))).map((one) => one.repository)
/** What GitHub was asked since the last time. */
const asked = () => github.requests.splice(0)

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  github = accountsOnGithub()
  github.addAccount(ACME, 'acme')
  github.addAccount(GLOBEX, 'globex')
  github.create(SHOP, ACME, 'shop')
})

describe('while somebody is away nothing changes, and the next look makes up for it', () => {
  test('GitHub', async () => {
    await addProject('1')
    await look()
    github.rename({ [SHOP]: 'store' })
    github.isAway = true
    await expect(look()).rejects.toThrow('502')
    expect(await links()).toEqual(['acme/shop'])
    github.isAway = false
    await look()
    expect(await links()).toEqual(['acme/store'])
  })

  test('GitHub for one account, which does not hold up the others', async () => {
    github.create(9002, GLOBEX, 'site')
    await addProject('1')
    await addProject('2', 'globex/site')
    await look()
    github.rename({ [SHOP]: 'store', 9002: 'www' })
    github.silence(ACME)
    await look()
    expect(await links()).toEqual(['acme/shop', 'globex/www'])
    github.silence(ACME, false)
    await look()
    expect(await links()).toEqual(['acme/store', 'globex/www'])
  })

  test('GitHub for one account for minutes, which are the wait of all the others only once', async () => {
    const { octokitFor } = github.source
    const others = Promise.withResolvers<void>()
    spyOn(github.source, 'octokitFor').mockImplementation(async (id) => {
      if (id === GLOBEX * 10) others.resolve()
      else await others.promise
      return await octokitFor(id)
    })
    await addProject('1')
    await look()
    github.rename({ [SHOP]: 'store' })
    await look()
    expect(await links()).toEqual(['acme/store'])
  })

  describe('GitHub in the middle of a list', () => {
    const wait = globalThis.setTimeout
    const waits = spyOn(globalThis, 'setTimeout')
    afterAll(() => waits.mockRestore())
    beforeEach(() => {
      waits.mockImplementation(((run: () => void, ms = 0, ...own: unknown[]) =>
        wait(run, ms === PAGE_ANSWER_MS ? 20 : ms, ...own)) as unknown as typeof setTimeout)
      for (let id = 100; id < 600; id += 1) github.create(id, ACME, `app-${id}`)
    })

    test('of one account: half of it counts for nothing, and the others wait for one page', async () => {
      github.create(9002, GLOBEX, 'site')
      await addProject('1')
      await addProject('2', 'globex/site')
      await look()
      github.rename({ [SHOP]: 'store', 9002: 'www' })
      const never = new Promise<void>(() => {})
      github.pageOf = async (login, page) => {
        if (login === 'acme' && page === 3) await never
      }
      expect(await look()).toBe(false)
      expect(await links()).toEqual(['acme/shop', 'globex/www'])
    })

    test('that takes long as a whole, but goes on', async () => {
      await addProject('1', 'acme/app-599')
      github.rename({ 599: 'last' })
      github.pageOf = () => Bun.sleep(8)
      await look()
      expect(await links()).toEqual(['acme/last'])
    })
  })

  test('GitHub for one account, which is not asked for what the others do not show either', async () => {
    await addProject('1')
    await addProject('10', 'acme/gone-by-now')
    github.silence(GLOBEX)
    asked()
    await look()
    expect(asked().filter((one) => one.endsWith(' globex'))).toEqual([
      'token globex',
      'GET /installation/repositories globex',
    ])
    github.silence(GLOBEX, false)
    await look()
    expect(asked()).toContain('GET /repos/acme/gone-by-now globex')
  })

  test('studio, or one from before it was told of names', async () => {
    await addProject('1')
    await look()
    github.rename({ [SHOP]: 'store' })
    studio.refused = ['repositories/renamed']
    await look()
    expect(await links()).toEqual(['acme/shop'])
    studio.refused = []
    await look()
    expect(await links()).toEqual(['acme/store'])
  })

  test('studio in the middle of a repository that changes hands', async () => {
    await addProject('1')
    await look()
    github.give(SHOP, GLOBEX)
    studio.refused = ['projects/created']
    await look()
    expect(await links()).toEqual(['acme/shop'])
    studio.refused = []
    await look()
    expect(await links()).toEqual(['globex/shop'])
  })
})

test('an installation nobody let in is not asked', async () => {
  await addProject('1')
  studio.standing = { isApproved: false, isKnown: true }
  dropStudioCache('installation')
  await look()
  expect(asked()).toEqual(['GET /app/installations'])
})

describe('what GitHub does not show', () => {
  /** Sorted, because the links come from the database in no order. */
  const sought = () =>
    asked()
      .filter((one) => /^(names|GET .repos)/.test(one))
      .sort()

  test('is looked for once a day, under the name it is linked by', async () => {
    await addProject('10', 'acme/gone')
    await addProject('11', 'initech/not-ours')
    const everywhere = ['acme/gone', 'initech/not-ours'].flatMap((slug) => [
      `GET /repos/${slug} acme`,
      `GET /repos/${slug} globex`,
    ])
    await look()
    expect(sought()).toEqual(everywhere)
    for (const hours of [1, 12, 23]) {
      setSystemTime(Date.now() + hours * HOUR)
      await look()
      setSystemTime()
      expect(sought()).toEqual([])
    }
    setSystemTime(Date.now() + 25 * HOUR)
    await look()
    expect(sought()).toEqual(everywhere)
    expect(await links()).toEqual(['acme/gone', 'initech/not-ours'])
  })

  test('is looked for with one question to each account when it is a lot', async () => {
    for (let id = 100; id < 200; id += 1) await addProject(`${id}`, `acme/gone-${id}`)
    await look()
    expect(sought()).toEqual(['names acme', 'names globex'])
  })

  test('is found by its name if everybody may see it, where the App is not installed too', async () => {
    github.addAccount(12, 'initech', { hasApp: false })
    github.create(9004, 12, 'site', false)
    await addProject('12', 'initech/site')
    await look()
    github.renameAccount(12, 'initrode')
    await look()
    expect(await links()).toEqual(['initrode/site'])
  })
})

describe('a repository given to an account that nobody let in', () => {
  const reviewedAs = async () =>
    (await db.select().from(pullRequestTable)).map(({ owner, repo }) => `${owner}/${repo}`)

  test.each([
    ['private', '12'],
    ['public', '13'],
  ])('keeps its name, in both apps, until that account is: a %s one', async (kind, projectId) => {
    github.addAccount(12, 'initech', { hasApp: false })
    github.create(9004, ACME, 'site', kind === 'private')
    await addProject(projectId, 'acme/site')
    await db
      .insert(pullRequestTable)
      .values({ owner: 'acme', repo: 'site', number: 7, repositoryId: 9004 })
    await look()
    github.give(9004, 12)
    await look()
    expect([await links(), await reviewedAs()]).toEqual([['acme/site'], ['acme/site']])
    expect(JSON.stringify(studio.posts)).not.toContain('initech')

    studio.reset()
    github.letIn(12)
    await look()
    expect([await links(), await reviewedAs()]).toEqual([['initech/site'], ['initech/site']])
    expect(studio.paths()).toEqual(['repositories/renamed', 'projects/created'])
    const site = { id: 9004, name: 'site', was: 'acme/site' }
    expect(studio.posts[0]?.body.accounts).toContainEqual({
      id: 12,
      login: 'initech',
      repositories: [site],
    })
  })
})

test('a thousand projects in ten accounts cost about twenty requests an hour', async () => {
  github = accountsOnGithub()
  for (let account = 1; account <= 10; account += 1) {
    github.addAccount(account, `org-${account}`)
    const ids = Array.from({ length: 100 }, (_, at) => account * 1_000 + at)
    for (const id of ids) github.create(id, account, `app-${id}`)
    await db
      .insert(projectTable)
      .values(
        ids.map((id) => ({ id: `${id}`, name: `${id}`, repository: `org-${account}/app-${id}` })),
      )
  }
  await look()
  expect(asked()).toHaveLength(21)
  await look()
  expect(asked()).toHaveLength(21)
  github.renameAccount(3, 'org-three')
  await look()
  expect(asked()).toHaveLength(21)
  expect((await links()).filter((one) => one?.startsWith('org-three/'))).toHaveLength(100)
})
