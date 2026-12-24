import { beforeEach, describe, expect, test } from 'bun:test'
import { triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { getSuppressions, SUPPRESSION_LIMIT } from '../src/queries'

const SCOPE = 'netko/api'
const LAST_YEAR = new Date(Date.UTC(2025, 5, 1))
const NEXT_WEEK = new Date(Date.now() + 7 * 86_400_000)

type Decision = typeof triageState.$inferInsert
const finding = (itemRef: string, over: Partial<Decision> = {}): Decision => ({
  scope: SCOPE,
  itemKind: 'finding',
  itemRef,
  status: 'dismissed',
  updatedAt: LAST_YEAR,
  ...over,
})
const refsOf = ({ suppressions }: Awaited<ReturnType<typeof getSuppressions>>) =>
  suppressions.map(({ itemRef }) => itemRef)

beforeEach(() => emptyTestDatabase(db))

describe('what the reviewer is told not to raise again', () => {
  test('an old dismissal stays, however many reviews were set aside since', async () => {
    const reviews = Array.from({ length: SUPPRESSION_LIMIT + 1 }, (_, at) =>
      finding(`review-${at}`, {
        itemKind: 'review',
        status: 'snoozed',
        snoozedUntil: NEXT_WEEK,
        updatedAt: new Date(),
      }),
    )
    await db.insert(triageState).values([finding('src/cart.ts:Totals skip the last item')])
    await db.insert(triageState).values(reviews)
    const told = await getSuppressions(SCOPE)
    expect(refsOf(told)).toEqual(['src/cart.ts:Totals skip the last item'])
    expect(told.isTruncated).toBe(false)
  })

  test('a finding brought back, or snoozed until yesterday, may be raised', async () => {
    const yesterday = new Date(Date.now() - 86_400_000)
    await db
      .insert(triageState)
      .values([
        finding('a.ts:Brought back', { status: 'open' }),
        finding('a.ts:Snooze over', { status: 'snoozed', snoozedUntil: yesterday }),
        finding('a.ts:Snoozed', { status: 'snoozed', snoozedUntil: NEXT_WEEK }),
        finding('a.ts:Elsewhere', { scope: 'netko/web' }),
      ])
    expect(refsOf(await getSuppressions(SCOPE))).toEqual(['a.ts:Snoozed'])
  })
})
