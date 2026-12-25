import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { acceptIssueTransition } from '../src/alerts'
import {
  addTriageComment,
  assignTriageItem,
  recordTriageDecision,
  saveGithubSnapshot,
  setRepositoryWatched,
} from '../src/mutations'
import { realtimeBus } from '../src/realtime'

const REVIEW = { scope: 'netko/api', itemKind: 'review', itemRef: '#7' } as const
const told: string[][] = []
let stop = () => {}

beforeAll(() => {
  stop = realtimeBus.subscribe((topics) => told.push(topics))
})
afterAll(() => stop())

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'juan', email: 'juan@netko.test' })
  await saveGithubSnapshot('juan', {
    organizations: [
      { installationId: 1, accountId: 900, login: 'netko', accountType: 'Organization' },
    ],
    repositories: [{ id: 10, installationId: 1, owner: 'netko', name: 'api' }],
    installed: [{ installationId: 1, repositoryIds: [10] }],
    unreadInstallationIds: [],
  })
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
