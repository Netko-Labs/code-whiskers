import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { evaluateRule } from '../../src/alerts'
import { addEvent, addIssue, addProject, addReview, NOW, rule } from '../support/alerts'

const ACME = 5
const SHOP = 9001
const IDS = { repositoryId: SHOP, repositoryOwnerId: ACME, repositoryKnownAs: 'acme/shop' }

const refsOf = async (patch: Parameters<typeof rule>[0]) =>
  (await evaluateRule(rule(patch), NOW)).firings.map((firing) => firing.subject.ref)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addProject('1', 'acme/shop')
  await db.update(projectTable).set(IDS)
})

describe('a rule for all projects of an organization', () => {
  let issue = ''
  beforeEach(async () => {
    issue = await addIssue()
    await addEvent(issue, {})
  })

  test('misses nothing after the account was renamed, though the link has its old login', async () => {
    expect(await refsOf({ owner: 'acme-inc', ownerId: ACME })).toEqual([issue])
    expect(await refsOf({ owner: 'globex', ownerId: 9 })).toEqual([])
  })

  test('goes by the login where an id is missing, on either side', async () => {
    expect(await refsOf({ owner: 'acme' })).toEqual([issue])
    await db.update(projectTable).set({ repositoryOwnerId: null })
    expect(await refsOf({ owner: 'acme', ownerId: ACME })).toEqual([issue])
  })

  test('does not take the ids of a link that a worker from before them changed', async () => {
    await db.update(projectTable).set({ repository: 'globex/site' })
    expect(await refsOf({ owner: 'acme', ownerId: ACME })).toEqual([])
    expect(await refsOf({ owner: 'globex', ownerId: 9 })).toEqual([issue])
  })
})

test('a rule about all reviews hears of those that still have the login from before', async () => {
  const review = await addReview({ status: 'failed', installationId: 50 })
  await addReview({ status: 'failed', owner: 'globex', installationId: 90 })
  const failures = { triggers: ['review_failed' as const], owner: 'acme-inc' }
  expect(await refsOf({ ...failures, installationId: 50 })).toEqual([review])
  expect(await refsOf(failures)).toEqual([])
})

test('a rule about the reviews of one project hears of them under the new name too', async () => {
  const review = { status: 'failed' as const, owner: 'acme', repo: 'store' }
  const renamed = await addReview({ ...review, repositoryId: SHOP })
  await addReview({ ...review, repositoryId: 9002 })
  expect(await refsOf({ triggers: ['review_failed'], projectIds: ['1'] })).toEqual([renamed])
  const named = await addReview({ status: 'failed', prNumber: 8 })
  expect((await refsOf({ triggers: ['review_failed'], projectIds: ['1'] })).sort()).toEqual(
    [renamed, named].sort(),
  )
})
