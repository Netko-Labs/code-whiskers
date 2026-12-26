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
import { type InstallationWebhook, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import * as access from '../../src/github-access/access'
import { hearNames, lookSoonAt, startNameLoop } from '../../src/renames'
import {
  ASK_STUDIO_EVERY_MS,
  FIRST_LOOK_MS,
  HINT_PAUSE_MS,
  LOOK_EVERY_MS,
} from '../../src/renames/constants'
import { lookAtNames } from '../../src/renames/look'
import * as answers from '../../src/review/in-time'
import { accountsOnGithub, type GithubAccounts } from '../support/accounts'
import { addProject } from '../support/alerts'
import { eventually } from '../support/eventually'
import { lookIsOver } from '../support/look-is-over'
import { startFakeStudio } from '../support/studio'

/** Each for one test: how often an account was looked at in vain is remembered. */
const INITECH = 41
const HOOLI = 42
const UMBRELLA = 43
const WAYNE = 44
const TYRELL = 45
const STARK = 46
const OSCORP = 47
const SOYLENT = 48
const GLOBEX = 9

const studio = startFakeStudio()
afterAll(() => studio.stop())
afterEach(async () => {
  setSystemTime()
  await lookIsOver()
})

let github: GithubAccounts

const links = async () => (await db.select().from(projectTable)).map((one) => one.repository)
/** What GitHub was asked since the last time. */
const asked = () => github.requests.splice(0)

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  github = accountsOnGithub()
  github.addAccount(GLOBEX, 'globex')
  spyOn(access, 'githubAsApp').mockImplementation(() => github.source)
})

describe('a look somebody asked for is repeated until GitHub and studio have both answered', () => {
  /** In seconds, to the nearest ten: a busy machine takes one or two of them itself. */
  let pauses: number[]

  /** It runs in this process, and its timers are as long as an earlier test has moved the clock. */
  const isOfPostgres = () => new Error().stack?.includes('/pglite/') === true

  /** A second of them is a millisecond here. What else waits is left alone. */
  function hurryPauses() {
    const { setTimeout: wait } = globalThis
    const hurryFrom =
      (least: number) =>
      (run: () => void, ms = 0, ...own: unknown[]) => {
        if (ms < least || own.length > 0 || isOfPostgres()) return wait(run, ms, ...own)
        pauses.push(Math.round(ms / 10_000) * 10)
        return wait(run, ms / 1_000)
      }
    const sleep = hurryFrom(ASK_STUDIO_EVERY_MS)
    spyOn(globalThis, 'setTimeout').mockImplementation(
      hurryFrom(HINT_PAUSE_MS - 1_000) as typeof setTimeout,
    )
    spyOn(Bun, 'sleep').mockImplementation((ms) => new Promise((done) => sleep(done, Number(ms))))
    spyOn(answers, 'inTime').mockImplementation((answer) => answer)
  }

  beforeEach(async () => {
    for (const id of [INITECH, HOOLI, UMBRELLA, WAYNE, TYRELL, STARK, OSCORP, SOYLENT]) {
      github.addAccount(id, `org-${id}`)
      github.create(id * 100, id, 'app')
      await addProject(`${id}`, `org-${id}/app`)
    }
    await lookAtNames(github.source)
    asked()
    pauses = []
    hurryPauses()
  })

  const isMoved = (id: number) =>
    eventually(async () => expect(await links()).toContain(`org-${id}/shop`))
  /** Up to five minutes. */
  const isTriedLessAndLess = () =>
    eventually(() => expect(pauses.slice(0, 6)).toEqual([30, 60, 120, 240, 300, 300]))

  test('GitHub is silent', async () => {
    github.rename({ [INITECH * 100]: 'shop' })
    github.silence(INITECH)
    lookSoonAt(INITECH)
    await isTriedLessAndLess()
    expect(await links()).toContain(`org-${INITECH}/app`)
    github.silence(INITECH, false)
    await isMoved(INITECH)
  })

  test('studio breaks off in the middle', async () => {
    github.give(HOOLI * 100, GLOBEX)
    studio.refused = ['projects/created']
    lookSoonAt(HOOLI)
    await isTriedLessAndLess()
    expect(await links()).toContain(`org-${HOOLI}/app`)
    studio.refused = []
    await eventually(async () => expect(await links()).toContain('globex/app'))
  })

  test.each([
    ['away', UMBRELLA],
    ['from before it could be told', WAYNE],
  ])('studio is %s, and GitHub is not asked before that changes', async (kind, id) => {
    github.rename({ [id * 100]: 'shop' })
    if (kind === 'away') studio.isAway = true
    else studio.refused = ['repositories/renamed']
    lookSoonAt(id)
    await eventually(() => expect(pauses.slice(0, 3)).toEqual([10, 10, 10]))
    expect(asked()).toEqual([])
    studio.reset()
    await isMoved(id)
  })

  test.each([
    ['the account', TYRELL, `GET /installation/repositories org-${TYRELL}`],
    ['the App', STARK, 'GET /app/installations'],
  ])('but not where GitHub refuses %s, which it goes on to do', async (kind, id, last) => {
    if (kind === 'the App') github.isKeyWrong = true
    else github.refuse(id)
    lookSoonAt(id)
    await eventually(() => expect(github.requests.at(-1)).toBe(last))
    await Bun.sleep(20)
    expect(pauses).toEqual([])

    // What webhooks say meanwhile is looked into less and less.
    for (const _ of ['once more', 'and again', 'and again']) {
      asked()
      lookSoonAt(id)
      await eventually(() => expect(github.requests.at(-1)).toBe(last))
      await Bun.sleep(5)
    }
    expect(pauses).toEqual([30, 60, 120])
  })

  /** GitHub sends one that says a repository of this account is called so. */
  const hearOf = (id: number, name: string) =>
    hearNames({
      installation: { id: id * 10 },
      repository: { id: id * 100, name, owner: { id, login: `org-${id}` } },
    } as InstallationWebhook)

  test('GitHub sends a webhook with a name that it does not list yet', async () => {
    let lists = 0
    github.pageOf = async () => {
      lists += 1
      if (lists === 2) github.rename({ [OSCORP * 100]: 'shop' })
    }
    await hearOf(OSCORP, 'shop')
    await isMoved(OSCORP)
    expect(pauses).toEqual([30])
  })

  test('but only once for a webhook that is late, with a name from before', async () => {
    await hearOf(SOYLENT, 'former')
    await eventually(() => expect(pauses).toEqual([30]))
    await eventually(() => expect(asked()).toEqual([]))
    await Bun.sleep(100)
    expect(pauses).toEqual([30])
    expect(await links()).toContain(`org-${SOYLENT}/app`)
  })
})

describe('a worker', () => {
  let passes: { after: number; run: () => void }[]
  /** Seconds after the start, and every hour. What fails is tried again half a minute later. */
  const held = [FIRST_LOOK_MS, LOOK_EVERY_MS, HINT_PAUSE_MS]
  /** Each test comes an hour after the one before, which looked just as this one will. */
  let hour = 0

  beforeEach(async () => {
    hour += 1
    setSystemTime(Date.now() + hour * LOOK_EVERY_MS)
    passes = []
    github.create(9001, GLOBEX, 'shop')
    await addProject('1', 'globex/shop')
    github.rename({ 9001: 'store' })
    spyOn(access, 'hasGithubApp').mockReturnValue(true)
    const { setTimeout: wait } = globalThis
    const holding = (run: () => void, after = 0, ...own: unknown[]) => {
      const pause = held.find((ms) => after > ms - 1_000 && after <= ms)
      return pause ? passes.push({ after: pause, run }) : wait(run, after, ...own)
    }
    spyOn(globalThis, 'setTimeout').mockImplementation(holding as typeof setTimeout)
  })

  test('looks seconds after its start for what it missed, and once an hour', async () => {
    startNameLoop()
    passes[0]?.run()
    await eventually(async () => expect(await links()).toEqual(['globex/store']))
    expect(passes.map(({ after }) => after)).toEqual([FIRST_LOOK_MS, LOOK_EVERY_MS])
  })

  test('that finds GitHub silent then does not wait for the next hour', async () => {
    github.isAway = true
    startNameLoop()
    passes[0]?.run()
    await eventually(() => expect(passes).toHaveLength(3))
    expect(passes.map(({ after }) => after)).toEqual([FIRST_LOOK_MS, LOOK_EVERY_MS, HINT_PAUSE_MS])
    github.isAway = false
    passes[2]?.run()
    await eventually(async () => expect(await links()).toEqual(['globex/store']))
  })
})
