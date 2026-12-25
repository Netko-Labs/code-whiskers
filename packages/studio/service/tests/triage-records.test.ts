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
import { isHeld } from '../src/queries/triage/get-triage-for-user'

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

const pull = (itemRef: string, updatedAt: Date, fields = {}) => ({
  ...issue(itemRef, updatedAt, fields),
  scope: 'netko/api',
  itemKind: 'review' as const,
})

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
    }
    expect(await getTriageForUser('bruno')).toMatchObject([
      { ...REVIEW, status: 'archived', assigneeUserId: 'bruno', ...ana },
      { ...PATTERN, status: 'archived', assigneeUserId: 'bruno', ...ana },
    ])
  })

  test('read as done where an older console stored a word of its own for it', async () => {
    await db.insert(triageState).values([
      { ...REVIEW, status: 'archived', updatedBy: 'ana' },
      { ...PATTERN, status: 'dismissed' },
    ])
    await db.execute(sql`update triage_state set status = 'approved' where item_kind = 'review'`)
    await db.execute(sql`update triage_state set status = 'tracked' where item_kind = 'log'`)
    expect(await getTriageForUser('ana')).toMatchObject([
      { ...REVIEW, status: 'archived', decidedByName: 'Ana' },
      { ...PATTERN, status: 'archived' },
    ])
  })

  describe.each([
    ['on a project', issue],
    ['on a repository', pull],
  ])('%s, when there are more than it reads', (_, decision) => {
    test('keep what is owned, snoozed or archived until a date', async () => {
      await db.insert(triageState).values([
        decision('mine', LONG_AGO, { status: 'open', assigneeUserId: 'ana' }),
        decision('snoozed', LONG_AGO, {
          status: 'snoozed',
          snoozedUntil: new Date('2999-01-01'),
        }),
        decision('until', LONG_AGO, { status: 'archived', archiveMode: 'until' }),
        decision('old news', LONG_AGO),
        ...Array.from({ length: TRIAGE_READ_LIMIT }, (_, i) => decision(`done ${i}`, new Date())),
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
          decision('just now', new Date()),
          ...Array.from({ length: TRIAGE_READ_LIMIT }, (_, i) =>
            decision(`mine ${i}`, LONG_AGO, mine),
          ),
        ])
      const refs = await refsReadBy('ana')
      expect(refs).toHaveLength(TRIAGE_READ_LIMIT + 1)
      expect(refs).toContain('just now')
    })
  })

  test('keep a snooze until its hour is over, whatever time zone the database speaks', async () => {
    const now = new Date()
    const snoozed = (hours: number) => ({
      status: 'snoozed',
      snoozedUntil: new Date(now.getTime() + hours * 3_600_000),
    })
    await db
      .insert(triageState)
      .values([
        issue('one more hour', LONG_AGO, snoozed(1)),
        issue('over for an hour', LONG_AGO, snoozed(-1)),
      ])
    // The zone belongs to a connection, and the pool has several.
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Niue']) {
      const held = await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('timezone', ${zone}, true)`)
        return await tx.select({ ref: triageState.itemRef }).from(triageState).where(isHeld(now))
      })
      expect(held).toEqual([{ ref: 'one more hour' }])
    }
  })
})
