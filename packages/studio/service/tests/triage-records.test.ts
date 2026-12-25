import { beforeEach, describe, expect, test } from 'bun:test'
import {
  organization,
  organizationMember,
  repository,
  setting,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { sql } from 'drizzle-orm'
import { assignTriageItem, recordTriageDecision } from '../src/mutations'
import { getTriageForUser } from '../src/queries'
import { TRIAGE_READ_LIMIT } from '../src/queries/triage/constants'

const NETKO = 1
const REVIEW = { scope: 'netko/api', itemKind: 'review', itemRef: '#7' } as const
const PATTERN = { scope: 'project:web', itemKind: 'log', itemRef: 'a1b2c3' } as const
const LONG_AGO = new Date('2025-01-05')

function issue(itemRef: string, updatedAt: Date, fields = {}) {
  return {
    scope: 'project:web',
    itemKind: 'issue' as const,
    itemRef,
    status: 'resolved' as const,
    updatedAt,
    ...fields,
  }
}

const refsReadBy = async (userId: string) =>
  (await getTriageForUser(userId)).map(({ itemRef }) => itemRef)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values([
    { id: 'ana', name: 'Ana', email: 'ana@netko.test', image: 'https://img.test/ana' },
    { id: 'bruno', name: 'Bruno', email: 'bruno@netko.test' },
  ])
  await db.insert(organization).values({
    installationId: NETKO,
    accountId: 901,
    login: 'netko',
    accountType: 'Organization',
  })
  await db.insert(setting).values({ key: 'github.approved_installations', value: [NETKO] })
  await db.insert(organizationMember).values([
    { installationId: NETKO, userId: 'ana' },
    { installationId: NETKO, userId: 'bruno' },
  ])
  await db.insert(repository).values({ id: 1, installationId: NETKO, owner: 'netko', name: 'api' })
})

describe('the decisions a console reads', () => {
  test('name whoever made each one, also after it was handed to somebody else', async () => {
    for (const item of [REVIEW, PATTERN]) {
      expect(await recordTriageDecision('ana', { ...item, status: 'archived' })).toBe(true)
      expect(await assignTriageItem('bruno', { ...item, assigneeUserId: 'bruno' })).toBe(true)
    }
    const ana = {
      decidedByUserId: 'ana',
      decidedByName: 'Ana',
      decidedByImage: 'https://img.test/ana',
    }
    expect(await getTriageForUser('bruno')).toMatchObject([
      { ...REVIEW, status: 'archived', assigneeUserId: 'bruno', ...ana },
      { ...PATTERN, status: 'archived', assigneeUserId: 'bruno', ...ana },
    ])
  })

  test('keep what is owned, snoozed or archived until a date when there are more than it reads', async () => {
    await db
      .insert(triageState)
      .values([
        issue('mine', LONG_AGO, { status: 'open', assigneeUserId: 'ana' }),
        issue('snoozed', LONG_AGO, { status: 'snoozed', snoozedUntil: new Date('2999-01-01') }),
        issue('until', LONG_AGO, { status: 'archived', archiveMode: 'until' }),
        issue('old news', LONG_AGO),
        ...Array.from({ length: TRIAGE_READ_LIMIT }, (_, i) => issue(`done ${i}`, new Date())),
      ])
    const refs = await refsReadBy('ana')
    expect(refs).toHaveLength(TRIAGE_READ_LIMIT + 3)
    expect(['mine', 'snoozed', 'until'].filter((ref) => !refs.includes(ref))).toEqual([])
    expect(refs).not.toContain('old news')
  })

  test('keep what was decided a moment ago, however many somebody still has', async () => {
    const mine = { status: 'open', assigneeUserId: 'ana' } as const
    await db
      .insert(triageState)
      .values([
        issue('just now', new Date()),
        ...Array.from({ length: TRIAGE_READ_LIMIT }, (_, i) => issue(`mine ${i}`, LONG_AGO, mine)),
      ])
    const refs = await refsReadBy('ana')
    expect(refs).toHaveLength(TRIAGE_READ_LIMIT + 1)
    expect(refs).toContain('just now')
  })

  test('keep a snooze until its hour is over, whatever time zone the database speaks', async () => {
    const inAnHour = new Date(Date.now() + 3_600_000)
    await db
      .insert(triageState)
      .values([
        issue('for an hour', LONG_AGO, { status: 'snoozed', snoozedUntil: inAnHour }),
        ...Array.from({ length: TRIAGE_READ_LIMIT }, (_, i) => issue(`done ${i}`, new Date())),
      ])
    await db.execute(sql`set time zone 'Pacific/Kiritimati'`)
    try {
      expect(await refsReadBy('ana')).toContain('for an hour')
    } finally {
      await db.execute(sql`reset time zone`)
    }
  })
})
