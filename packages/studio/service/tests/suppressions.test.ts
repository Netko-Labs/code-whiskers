import { beforeEach, describe, expect, test } from 'bun:test'
import { triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { and, eq } from 'drizzle-orm'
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
    expect(told.next).toBeNull()
  })

  test('is all of it, a page at a time, also when thousands were decided at once', async () => {
    const refs = Array.from({ length: SUPPRESSION_LIMIT * 2 + 1 }, (_, at) => `a.ts:Finding ${at}`)
    for (const at of [0, 1]) {
      const half = refs.slice((at * refs.length) / 2, ((at + 1) * refs.length) / 2)
      await db.insert(triageState).values(half.map((ref) => finding(ref, { updatedAt: undefined })))
    }
    await db.insert(triageState).values([finding('a.ts:The oldest')])

    const told: string[] = []
    let next: string | null | undefined
    let pages = 0
    while (next !== null) {
      const page = await getSuppressions(SCOPE, next)
      told.push(...refsOf(page))
      next = page.next
      pages += 1
    }
    expect(pages).toBe(3)
    expect(told.at(-1)).toBe('a.ts:The oldest')
    expect(told.toSorted()).toEqual([...refs, 'a.ts:The oldest'].toSorted())
  })

  test('goes on from its place, also when the decision there is gone or was made again', async () => {
    const places = ['gone', 'made again'].map((what) => ({ what, scope: `netko/${what}` }))
    for (const { scope } of places) {
      const newest = Array.from({ length: SUPPRESSION_LIMIT }, (_, at) =>
        finding(`a.ts:Finding ${at}`, { scope, updatedAt: new Date(2026, 0, 1, 0, 0, 0, at) }),
      )
      await db.insert(triageState).values([...newest, finding('a.ts:The oldest', { scope })])
    }
    const [gone, again] = await Promise.all(places.map(({ scope }) => getSuppressions(scope)))
    const isAt = (scope: string) =>
      and(eq(triageState.scope, scope), eq(triageState.itemRef, 'a.ts:Finding 0'))
    await db.delete(triageState).where(isAt('netko/gone'))
    await db.update(triageState).set({ note: 'said twice' }).where(isAt('netko/made again'))

    const rest = [
      await getSuppressions('netko/gone', gone?.next ?? undefined),
      await getSuppressions('netko/made again', again?.next ?? undefined),
    ]
    expect(rest.map(refsOf)).toEqual([['a.ts:The oldest'], ['a.ts:The oldest']])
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
