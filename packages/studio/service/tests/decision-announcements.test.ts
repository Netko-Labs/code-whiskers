import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { acceptIssueTransition } from '../src/alerts'
import {
  addTriageComment,
  assignTriageItem,
  decideInstallation,
  forgetInstallation,
  recordTriageDecision,
  saveGithubSnapshot,
  seeInstallation,
  setRepositoryWatched,
} from '../src/mutations'
import type { GithubSnapshot } from '../src/mutations/github/types'
import { realtimeBus } from '../src/realtime'

const REVIEW = { scope: 'netko/api', itemKind: 'review', itemRef: '#7' } as const
const NETKO = {
  installationId: 1,
  accountId: 900,
  login: 'netko',
  accountType: 'Organization' as const,
}
const ACME = { ...NETKO, installationId: 2, accountId: 901, login: 'acme' }
const API = { id: 10, installationId: 1, owner: 'netko', name: 'api' }
const WEB = { ...API, id: 11, name: 'web' }
const holding = (...repositoryIds: number[]) => [{ installationId: 1, repositoryIds }]
const KNOWN: GithubSnapshot = {
  organizations: [NETKO],
  repositories: [API],
  installed: holding(API.id),
  unreadInstallationIds: [],
}
const EVERYTHING_READ_BY_REPOSITORY = ['repositories', 'triage', 'memory', 'alerts']
const told: string[][] = []
let stop = () => {}

beforeAll(() => {
  stop = realtimeBus.subscribe((topics) => told.push(topics))
})
afterAll(() => stop())

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'juan', email: 'juan@netko.test' })
  await saveGithubSnapshot('juan', KNOWN)
  told.length = 0
})

type Item = typeof REVIEW | (Omit<typeof REVIEW, 'scope'> & { scope: string })

describe('what a person decides reaches every other open console, once', () => {
  const Writes: [string, (item: Item) => Promise<unknown>][] = [
    ['a decision', (item) => recordTriageDecision('juan', { ...item, status: 'archived' })],
    ['an assignment', (item) => assignTriageItem('juan', { ...item, assigneeUserId: 'juan' })],
    ['a comment', (item) => addTriageComment('juan', { ...item, body: 'Mine.' })],
  ]

  test.each(Writes)('%s', async (_name, write) => {
    expect(await write(REVIEW)).toBeTruthy()
    expect(told).toEqual([['triage']])
  })

  test.each(Writes)('%s on what they cannot see announces nothing', async (_name, write) => {
    expect(await write({ ...REVIEW, scope: 'other/secret' })).toBeFalsy()
    expect(told).toEqual([])
  })
})

test('a repository that is paused says so in every other open console, if it was theirs to pause', async () => {
  expect(await setRepositoryWatched('juan', 10, { isWatched: false })).toBe(true)
  expect(told).toEqual([['repositories']])
  expect(await setRepositoryWatched('somebody', 10, { isWatched: true })).toBe(false)
  expect(told).toEqual([['repositories']])
})

describe('a GitHub sync reaches every other open console', () => {
  test.each<[string, Partial<GithubSnapshot>]>([
    ['a repository more', { repositories: [API, WEB], installed: holding(API.id, WEB.id) }],
    ['one less', { repositories: [], installed: holding() }],
    ['one under a new name', { repositories: [{ ...API, name: 'server' }] }],
    ['one nobody else may see from now on', { repositories: [{ ...API, isPrivate: true }] }],
    ['an organization under a new name', { organizations: [{ ...NETKO, login: 'netko-labs' }] }],
    ['an organization that waits for approval', { organizations: [NETKO, ACME] }],
    ['an organization this person has left', { organizations: [], repositories: [] }],
  ])('once, when it finds %s', async (_what, found) => {
    await saveGithubSnapshot('juan', { ...KNOWN, ...found })
    expect(told).toEqual([EVERYTHING_READ_BY_REPOSITORY])
  })

  test('also when it is somebody new to an organization that is known', async () => {
    await db.insert(user).values({ id: 'ana', name: 'ana', email: 'ana@netko.test' })
    await saveGithubSnapshot('ana', KNOWN)
    expect(told).toEqual([EVERYTHING_READ_BY_REPOSITORY])
  })

  test('not when it finds what is known, though somebody has pushed since', async () => {
    const pushed = { ...API, language: 'Rust', pushedAt: new Date() }
    await saveGithubSnapshot('juan', { ...KNOWN, repositories: [pushed] })
    await saveGithubSnapshot('juan', { ...KNOWN, organizations: [], unreadInstallationIds: [1] })
    expect(told).toEqual([])
  })
})

describe('who may enter reaches every other open console', () => {
  const { installationId } = ACME
  const webhookOf = ({ installationId, accountId, login, accountType }: typeof NETKO) => ({
    installationId,
    account: { id: accountId, login, avatarUrl: null, type: accountType },
    installedBy: null,
  })

  test('when an account waits, is let in, is turned away and is gone from GitHub', async () => {
    await seeInstallation(webhookOf(ACME))
    expect(told.splice(0)).toEqual([['repositories']])
    for (const isAllowed of [true, false]) {
      expect(await decideInstallation('juan', installationId, isAllowed)).toBe('done')
      expect(told.splice(0)).toEqual([EVERYTHING_READ_BY_REPOSITORY])
    }
    await forgetInstallation(installationId)
    expect(told).toEqual([['repositories']])
  })

  test('not when nothing came of it', async () => {
    expect(await decideInstallation('juan', NETKO.installationId, false)).toBe('no-standing')
    expect(await decideInstallation('juan', installationId, false)).toBe('unknown')
    await seeInstallation(webhookOf(NETKO))
    expect(told).toEqual([])
  })
})

test('an issue that reopened by itself is news for its page and for the inbox', async () => {
  const transition = {
    issueId: '6762076c-880a-40ba-ac33-2830f16207d5',
    projectId: '1',
    kind: 'unarchived',
    eventId: '0b6c0f0e-6d0a-4a56-9a0e-3a3f6f1f9a11',
  } as const
  await acceptIssueTransition(transition)
  await acceptIssueTransition(transition)
  expect(told).toEqual([['issues', 'triage']])
})
