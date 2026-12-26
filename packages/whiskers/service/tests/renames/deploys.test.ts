import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  setSystemTime,
  spyOn,
  test,
} from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { projectTable, releaseCommitTable, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import * as access from '../../src/github-access/access'
import { type DeployOutcome, recordDeploy } from '../../src/mutations'
import { MAX_QUESTIONS, MAX_QUESTIONS_OF_ONE } from '../../src/renames/constants'
import * as hints from '../../src/renames/hints'
import { lookAtNames } from '../../src/renames/look'
import * as client from '../../src/review/github/client'
import { accountsOnGithub, type GithubAccounts } from '../support/accounts'
import { addProject } from '../support/alerts'
import { eventually } from '../support/eventually'
import { startFakeStudio } from '../support/studio'

const ACME = 5
const GLOBEX = 9
const SHOP = 9001
const API = 9002

const studio = startFakeStudio()
afterAll(() => studio.stop())
afterEach(() => mock.restore())
afterAll(() => setSystemTime())

let github: GithubAccounts
/** Each test begins when nothing GitHub was asked before counts any more. */
let day = 0

const projectOf = async (id: string) => {
  const [project] = await db.select().from(projectTable).where(eq(projectTable.id, id))
  if (!project) throw new Error(`no project ${id}`)
  return project
}
const report = async (repository: string, id = '1') =>
  recordDeploy(await projectOf(id), { version: '1.4.0', environment: 'production', repository })
const releasedFrom = async (id = '1') =>
  (await db.select().from(releaseTable).where(eq(releaseTable.projectId, id)))[0]?.repository
const namesOf = async (id: string) => [(await projectOf(id)).repository, await releasedFrom(id)]
/** Whose a name is. What another test left running may ask the same GitHub for anything else. */
const questions = () => github.requests.filter((one) => one.startsWith('GET /repos/'))
const refusedAs = (name: string): DeployOutcome => ({
  ok: false,
  status: 422,
  error: `repository must be ${name}, the project's own`,
})

beforeEach(async () => {
  day += 1
  setSystemTime(new Date(Date.UTC(2026, 0, day)))
  await emptyTestDatabase(db)
  studio.reset()
  github = accountsOnGithub()
  github.addAccount(ACME, 'acme')
  github.addAccount(GLOBEX, 'globex')
  github.create(SHOP, ACME, 'shop')
  github.create(API, ACME, 'api')
  spyOn(access, 'githubAsApp').mockImplementation(() => github.source)
  spyOn(hints, 'lookSoonAt').mockImplementation(() => {})
  await addProject('1', 'acme/shop')
  await lookAtNames(github.source)
  github.requests.splice(0)
})

describe('a deploy that nobody told of a new name before gets in', () => {
  test('under the name of now, and the project goes there with it', async () => {
    github.rename({ [SHOP]: 'store' })
    expect(await report('acme/store')).toMatchObject({ ok: true, version: '1.4.0' })
    expect(hints.lookSoonAt).toHaveBeenCalledWith(ACME)
    await lookAtNames(github.source)
    expect(await namesOf('1')).toEqual(['acme/store', 'acme/store'])
  })

  test('without waiting for what the App has to write', async () => {
    await addProject('2', 'acme/api')
    github.rename({ [SHOP]: 'store', [API]: 'gateway' })
    github.isWriting = true
    expect(await report('acme/store')).toMatchObject({ ok: true })
    expect(await report('acme/gateway', '2')).toMatchObject({ ok: true })
  })

  test('under the one from before, written into a workflow, and is kept under that of now', async () => {
    github.rename({ [SHOP]: 'store' })
    await lookAtNames(github.source)
    expect(await report('acme/shop')).toMatchObject({ ok: true })
    expect(await releasedFrom()).toBe('acme/store')
  })

  test('after its account was renamed', async () => {
    github.renameAccount(ACME, 'acme-inc')
    expect(await report('acme-inc/shop')).toMatchObject({ ok: true })
    await lookAtNames(github.source)
    expect(await namesOf('1')).toEqual(['acme-inc/shop', 'acme-inc/shop'])
  })

  test('after its repository was given to another account', async () => {
    github.give(SHOP, GLOBEX)
    expect(await report('globex/shop')).toMatchObject({ ok: true })
    await lookAtNames(github.source)
    expect(await namesOf('1')).toEqual(['globex/shop', 'globex/shop'])
  })

  test('with every commit since the last one, which was reported under the name from before', async () => {
    const shaOf = (letter: string) => letter.repeat(40)
    const [last, since, now] = [shaOf('a'), shaOf('b'), shaOf('c')]
    const request = async (route: string, { ref }: { ref: string }) =>
      route.includes('/compare/')
        ? { data: { commits: [{ sha: since }, { sha: now }] } }
        : { data: { sha: ref, commit: { message: 'Count in cents (#7)' } } }
    spyOn(client, 'octokitFor').mockResolvedValue({ request } as never)
    const report = async (version: string, repository: string, commitSha = '') =>
      recordDeploy(await projectOf('1'), {
        version,
        environment: 'production',
        repository,
        commitSha,
      })
    await report('1.3.0', 'acme/shop', last)
    github.rename({ [SHOP]: 'store' })
    setSystemTime(Date.now() + 60_000)
    await report('1.4.0', 'acme/store', now)
    await eventually(async () => {
      const commits = await db.select().from(releaseCommitTable)
      expect(commits.map(({ sha }) => sha).toSorted()).toEqual([last, since, now])
    })
    // Not by the link's name, which another repository may have by now.
    expect(client.octokitFor).toHaveBeenLastCalledWith('acme', 'store')
  })

  test('for a link from before GitHub’s ids were kept', async () => {
    await addProject('2', 'acme/api')
    github.rename({ [API]: 'gateway' })
    expect(await report('acme/gateway', '2')).toMatchObject({ ok: true })
  })

  test('for a public repository in an account that the App is not in', async () => {
    github.addAccount(7, 'initech', { hasApp: false })
    github.create(9003, 7, 'tps', false)
    await addProject('2', 'initech/tps')
    github.rename({ 9003: 'reports' })
    expect(await report('initech/reports', '2')).toMatchObject({ ok: true })
  })
})

describe('its release has the name of the link, whichever one the report used, and goes on with it', () => {
  test('to a third name that came before the link had the second', async () => {
    github.rename({ [SHOP]: 'store' })
    expect(await report('acme/store')).toMatchObject({ ok: true })
    github.rename({ [SHOP]: 'market' })
    await lookAtNames(github.source)
    expect(await namesOf('1')).toEqual(['acme/market', 'acme/market'])
  })

  test('back from an account that nobody let in, where it had another one', async () => {
    github.addAccount(7, 'initech', { hasApp: false })
    github.create(9003, ACME, 'site', false)
    await addProject('2', 'acme/site')
    await lookAtNames(github.source)
    github.give(9003, 7)
    expect(await report('initech/site', '2')).toMatchObject({ ok: true })
    expect(await namesOf('2')).toEqual(['acme/site', 'acme/site'])
    github.give(9003, ACME)
    github.rename({ 9003: 'site-two' })
    await lookAtNames(github.source)
    expect(await namesOf('2')).toEqual(['acme/site-two', 'acme/site-two'])
  })

  test('also when the link went on while the report came in', async () => {
    const before = await projectOf('1')
    github.rename({ [SHOP]: 'store' })
    await lookAtNames(github.source)
    const body = { version: '1.4.0', environment: 'production', repository: 'acme/shop' }
    expect(await recordDeploy(before, body)).toMatchObject({ ok: true })
    expect(await releasedFrom()).toBe('acme/store')
  })
})

describe('a deploy from somewhere else is refused, whatever the client key opens', () => {
  test('and the answer is the same whether that repository is there or not', async () => {
    for (const name of ['acme/api', 'acme/nothing', 'globex/nothing', 'nobody/nothing']) {
      expect(await report(name)).toEqual(refusedAs('acme/shop'))
    }
    expect(hints.lookSoonAt).not.toHaveBeenCalled()
    expect(await namesOf('1')).toEqual(['acme/shop', undefined])
  })

  test('and takes no longer where the other account is connected too', async () => {
    const { octokitFor } = github.source
    const isOtherAsked = Promise.withResolvers<void>()
    spyOn(github.source, 'octokitFor').mockImplementation(async (id) => {
      if (id === GLOBEX * 10) isOtherAsked.resolve()
      else await isOtherAsked.promise
      return await octokitFor(id)
    })
    expect(await report('globex/nothing')).toEqual(refusedAs('acme/shop'))
  })

  test('as from a new repository that has the project’s old name', async () => {
    github.rename({ [SHOP]: 'store' })
    await lookAtNames(github.source)
    github.create(9003, ACME, 'shop')
    expect(await report('acme/shop')).toEqual(refusedAs('acme/store'))
  })

  test('where no App can be asked', async () => {
    spyOn(access, 'githubAsApp').mockImplementation(() => null)
    expect(await report('acme/store')).toEqual(refusedAs('acme/shop'))
  })
})

describe('while GitHub does not say', () => {
  const unsaid: DeployOutcome = {
    ok: false,
    status: 503,
    waitSeconds: 30,
    error:
      "GitHub did not say whether acme/store is acme/shop, the project's own; send this again in 30s",
  }

  test('a report is told so and gets in later', async () => {
    github.rename({ [SHOP]: 'store' })
    github.isAway = true
    expect(await report('acme/store')).toEqual(unsaid)
    github.isAway = false
    expect(await report('acme/store')).toMatchObject({ ok: true })
  })

  test('for the account it would be in, no other one’s no counts', async () => {
    github.give(SHOP, GLOBEX)
    github.silence(GLOBEX)
    expect(await report('globex/shop')).toMatchObject({ status: 503 })
    github.silence(GLOBEX, false)
    const { octokitFor } = github.source
    spyOn(github.source, 'octokitFor').mockImplementation((id) =>
      id === ACME * 10 ? new Promise(() => {}) : octokitFor(id),
    )
    expect(await report('globex/shop')).toMatchObject({ ok: true })
  })

  test('a report under the name of the link needs no word of it', async () => {
    github.isAway = true
    expect(await report('Acme/Shop')).toMatchObject({ ok: true })
    expect(questions()).toEqual([])
  })
})

describe('GitHub is not asked for every name somebody makes up', () => {
  test('a flood for one project costs a handful of questions, and others get their answers', async () => {
    await addProject('2', 'acme/api')
    const outcomes = await Promise.all(
      Array.from({ length: 300 }, (_, at) => report(`acme/made-up-${at}`)),
    )
    const crowded = outcomes.filter((one) => !one.ok && one.status === 429)
    expect(crowded).toHaveLength(300 - MAX_QUESTIONS_OF_ONE)
    expect(crowded[0]).toMatchObject({ waitSeconds: 600 })
    expect(questions()).toHaveLength(MAX_QUESTIONS_OF_ONE)
    github.rename({ [API]: 'gateway' })
    expect(await report('acme/gateway', '2')).toMatchObject({ ok: true })
  })

  test('nor one for a hundred projects', async () => {
    for (let id = 10; id < 110; id += 1) await addProject(String(id), 'acme/shop')
    const ids = Array.from({ length: 100 }, (_, at) => String(at + 10))
    const outcomes = await Promise.all(ids.map((id) => report('acme/made-up', id)))
    expect(outcomes.filter((one) => !one.ok && one.status === 422)).toHaveLength(MAX_QUESTIONS)
  })

  test('twenty jobs of one workflow ask once, and those after it not at all', async () => {
    github.rename({ [SHOP]: 'store' })
    const project = await projectOf('1')
    const body = { version: '1.4.0', environment: 'production', repository: 'acme/store' }
    const jobs = Array.from({ length: 20 }, () => recordDeploy(project, body))
    expect((await Promise.all(jobs)).every(({ ok }) => ok)).toBe(true)
    expect(await recordDeploy(project, body)).toMatchObject({ ok: true })
    expect(questions()).toEqual(['GET /repos/acme/store acme'])
  })
})
