import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { saveGithubSnapshot, takeNames } from '../src/mutations'
import { announceNews } from '../src/whiskers'
import { NEWS_RETRY_MS } from '../src/whiskers/constants'
import { connectWhiskers } from './support'
import { NETKO, signsIn } from './support/installed'

const API = 10
const ACME = 77
const settled = () => Bun.sleep(5)
const NEWS = '/internal/repositories/renamed'

let told: { path: string; body: unknown }[] = []
let answer: () => Response = () => Response.json({ ok: true })

const fetched = spyOn(globalThis, 'fetch')
afterAll(() => fetched.mockRestore())

/** What GitHub calls netko and its repository at this sync. */
const sync = (name: string, login = NETKO.login) =>
  saveGithubSnapshot('juan', {
    organizations: [
      { installationId: NETKO.id, accountId: NETKO.accountId, login, accountType: NETKO.type },
    ],
    repositories: [{ id: API, installationId: NETKO.id, owner: login, name }],
    installed: [{ installationId: NETKO.id, repositoryIds: [API] }],
    unreadInstallationIds: [],
  })

connectWhiskers()
beforeEach(async () => {
  answer = () => Response.json({ ok: true })
  fetched.mockImplementation((async (url: URL, init: RequestInit) => {
    told.push({ path: url.pathname, body: JSON.parse(String(init.body)) })
    return answer()
  }) as unknown as typeof fetch)
  await emptyTestDatabase(db)
  await signsIn('juan', NETKO)
  await sync('api')
  told = []
})

test.each([
  ['repository', () => sync('gateway')],
  ['account', () => sync('api', 'netko-inc')],
])('a sync that finds another name for a %s says where whiskers has to look', async (_, find) => {
  await find()
  expect(told).toEqual([{ path: NEWS, body: { accounts: [NETKO.accountId] } }])
})

test('one that finds what is known says nothing, and neither do names from whiskers', async () => {
  await sync('api')
  const repositories = [{ id: API, name: 'gateway' }]
  await takeNames([{ id: NETKO.accountId, login: 'netko-inc', repositories }])
  expect(told).toEqual([])
})

describe('whiskers', () => {
  const retries: (() => void)[] = []
  const wait = globalThis.setTimeout
  const waits = spyOn(globalThis, 'setTimeout')
  beforeEach(() => {
    retries.length = 0
    waits.mockImplementation(((run: () => void, ms = 0, ...own: unknown[]) => {
      if (ms < NEWS_RETRY_MS || own.length > 0) return wait(run, ms, ...own)
      retries.push(run)
      return { unref: () => {} }
    }) as unknown as typeof setTimeout)
  })
  afterAll(() => waits.mockRestore())

  test('that is away holds up nobody, and hears of all it missed once it is back', async () => {
    answer = () => {
      throw new Error('ECONNREFUSED')
    }
    expect(await sync('gateway')).toMatchObject({ repositories: 1 })
    await settled()
    answer = () => new Response('Bad gateway', { status: 502 })
    await announceNews([ACME])
    expect(told.map(({ body }) => body)).toEqual([
      { accounts: [NETKO.accountId] },
      { accounts: [NETKO.accountId, ACME] },
    ])

    answer = () => Response.json({ ok: true })
    told = []
    for (const retry of retries.splice(0)) retry()
    await settled()
    expect(told).toEqual([{ path: NEWS, body: { accounts: [NETKO.accountId, ACME] } }])
    expect(retries).toEqual([])
  })

  test('from before it could be told is not told again', async () => {
    answer = () => new Response('NOT_FOUND', { status: 404 })
    expect(await sync('gateway')).toMatchObject({ repositories: 1 })
    await settled()
    expect(told).toHaveLength(1)
    expect(retries).toEqual([])
  })
})

test('without a token that both share there is nobody to tell', async () => {
  studioEnvConfig.whiskers.internalToken = ''
  await sync('gateway')
  expect(told).toEqual([])
})
