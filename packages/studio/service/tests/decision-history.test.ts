import { beforeEach, describe, expect, test } from 'bun:test'
import {
  organization,
  organizationMember,
  repository,
  setting,
  type TriageDecisionBody,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { recordTriageDecision } from '../src/mutations'
import { getRecentTriageActivity, getTriageActivity } from '../src/queries'

const NETKO = 1
const REVIEW = { scope: 'netko/api', itemKind: 'review', itemRef: '#7' } as const
const PATTERN = { scope: 'project:web', itemKind: 'log', itemRef: 'a1b2c3' } as const
const LATER = new Date('2027-01-05T09:00:00.000Z')

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'ana', name: 'Ana', email: 'ana@netko.test' })
  await db
    .insert(organization)
    .values({ installationId: NETKO, accountId: 901, login: 'netko', accountType: 'Organization' })
  await db.insert(setting).values({ key: 'github.approved_installations', value: [NETKO] })
  await db.insert(organizationMember).values({ installationId: NETKO, userId: 'ana' })
  await db.insert(repository).values({ id: 1, installationId: NETKO, owner: 'netko', name: 'api' })
})

/** One after the other, as a person does: the history is read by the millisecond. */
const decide = async (...decisions: TriageDecisionBody[]) => {
  for (const decision of decisions) {
    expect(await recordTriageDecision('ana', decision)).toBe(true)
    await Bun.sleep(2)
  }
}

describe('what was decided about something without a lifecycle', () => {
  test.each([REVIEW, PATTERN])(
    'stays in its history, with who and until when: %p',
    async (item) => {
      await decide(
        { ...item, status: 'snoozed', snoozedUntil: LATER },
        { ...item, status: 'archived' },
        { ...item, status: 'open' },
      )
      const history = await getTriageActivity(item)
      expect(history.map(({ kind, actorName }) => [kind, actorName])).toEqual([
        ['snoozed', 'Ana'],
        ['done', 'Ana'],
        ['moved_back', 'Ana'],
      ])
      expect(history[0]?.data).toEqual({ until: LATER.toISOString() })
    },
  )

  test('is in the feed of whoever may see it', async () => {
    await decide({ ...REVIEW, status: 'archived' }, { ...PATTERN, status: 'archived' })
    const feed = await getRecentTriageActivity('ana', 10)
    expect(feed.map(({ kind, itemKind }) => [kind, itemKind])).toEqual([
      ['done', 'log'],
      ['done', 'review'],
    ])
    expect(await getRecentTriageActivity('nobody', 10)).toEqual([])
  })

  test('a dismissed finding is told on its review, not here', async () => {
    const finding = { ...REVIEW, itemKind: 'finding', itemRef: 'src/a.ts::Leak' } as const
    await decide({ ...finding, status: 'dismissed' })
    expect(await getTriageActivity(finding)).toEqual([])
  })

  test('what they may not decide leaves no trace', async () => {
    const secret = { ...REVIEW, scope: 'other/secret' }
    expect(await recordTriageDecision('ana', { ...secret, status: 'archived' })).toBe(false)
    expect(await getTriageActivity(secret)).toEqual([])
  })
})
