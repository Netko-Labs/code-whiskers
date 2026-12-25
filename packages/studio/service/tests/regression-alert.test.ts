import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import {
  type IssueTransitionBody,
  IssueTransitionBodySchema,
  organization,
  triageActivity,
  triageState,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { sql } from 'drizzle-orm'
import { acceptIssueTransition } from '../src/alerts'
import { settleDeliveries } from '../src/alerts/delivery'
import { addDestination, addOrganizations, addRule, firingsOf, startReceiver } from './support'

const ISSUE = '6762076c-880a-40ba-ac33-2830f16207d5'

const receiver = startReceiver()
afterAll(() => receiver.stop())

const regression = (patch: Partial<IssueTransitionBody> = {}) =>
  IssueTransitionBodySchema.parse({
    issueId: ISSUE,
    projectId: 'p1',
    kind: 'regressed',
    eventId: '0b6c0f0e-6d0a-4a56-9a0e-3a3f6f1f9a11',
    title: 'TypeError: cart is empty',
    release: 'web@2',
    environment: 'production',
    repository: 'netko/shop',
    ...patch,
  })

const watching = () => addRule({ triggers: ['issue_regressed'], environment: 'production' })

/** What a studio that goes away in the middle leaves behind: the statement never comes back. */
const whileFiringsFail = async (work: () => Promise<unknown>) => {
  await db.execute(sql`create function studio_goes_away() returns trigger language plpgsql
    as $$ begin raise exception 'studio went away'; end $$`)
  await db.execute(sql`create trigger studio_goes_away before insert on alert_firing
    for each row execute function studio_goes_away()`)
  try {
    await work()
  } finally {
    await db.execute(sql`drop function studio_goes_away cascade`)
  }
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
  receiver.received.length = 0
})

describe('a resolved issue that comes back', () => {
  test('is on its timeline and told at once, once however often whiskers says it', async () => {
    const rule = await watching()
    await addDestination('ops')
    expect(await acceptIssueTransition(regression())).toBe(true)
    expect(await acceptIssueTransition(regression())).toBe(false)
    await settleDeliveries()

    expect(await db.$count(triageActivity)).toBe(1)
    expect(await firingsOf(rule)).toMatchObject([
      { trigger: 'issue_regressed', subjectRef: ISSUE, status: 'delivered' },
    ])
    expect(receiver.received).toHaveLength(1)
    expect(JSON.stringify(receiver.received)).toContain('TypeError: cart is empty')
  })

  test('is told in full by the next post when studio went away before the alert was written', async () => {
    const [first, second] = [await watching(), await watching()]
    await whileFiringsFail(async () => {
      await expect(acceptIssueTransition(regression())).rejects.toThrow()
    })
    expect(await db.$count(triageActivity)).toBe(0)
    expect(await db.$count(triageState)).toBe(0)

    expect(await acceptIssueTransition(regression())).toBe(true)
    expect(await firingsOf(first)).toHaveLength(1)
    expect(await firingsOf(second)).toHaveLength(1)
  })

  test('alerts the account under its new login while the project is linked by the old one', async () => {
    const rule = await watching()
    await db.update(organization).set({ login: 'netko-inc', accountId: 901 })
    await acceptIssueTransition(regression({ repositoryOwnerId: 902 }))
    expect(await firingsOf(rule)).toEqual([])
    const eventId = crypto.randomUUID()
    await acceptIssueTransition(regression({ eventId, repositoryOwnerId: 901 }))
    expect(await firingsOf(rule)).toHaveLength(1)
  })

  test('alerts only the rules whose filters it passes', async () => {
    const [rule, staging] = [
      await watching(),
      await addRule({ triggers: ['issue_regressed'], environment: 'staging' }),
    ]
    await acceptIssueTransition(regression())
    expect(await firingsOf(rule)).toHaveLength(1)
    expect(await firingsOf(staging)).toEqual([])
  })
})

test('an archive that ran out is on the timeline and alerts nobody', async () => {
  const rule = await watching()
  expect(await acceptIssueTransition(regression({ kind: 'unarchived' }))).toBe(true)
  expect(await db.$count(triageActivity)).toBe(1)
  expect(await firingsOf(rule)).toEqual([])
})
