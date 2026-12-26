import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eventTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { previewCondition } from '../src/alerts'
import { UNTITLED_EVENT } from '../src/tracker'
import {
  addEvent,
  addIssue,
  addProject,
  addReview,
  ago,
  DAY,
  HOUR,
  MIN,
  NOW,
  rule,
} from './support/alerts'

const preview = (patch: Parameters<typeof rule>[0]) => previewCondition(rule(patch), NOW)
const volumeOf = ({ history }: Awaited<ReturnType<typeof preview>>) =>
  history.buckets.reduce((total, bucket) => total + bucket.volume, 0)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addProject()
})

describe('previewing a new-issue rule', () => {
  test('counts what the loop would send: first events there, not issues born elsewhere', async () => {
    const shipped = await addIssue({ title: 'Shipped', firstSeen: ago(20 * DAY) })
    await addEvent(shipped, { environment: 'staging', receivedAt: ago(20 * DAY) })
    await addEvent(shipped, { receivedAt: ago(2 * DAY) })
    const known = await addIssue({ title: 'Known', firstSeen: ago(30 * DAY) })
    await addEvent(known, { receivedAt: ago(30 * DAY) })
    await addEvent(known, { receivedAt: ago(DAY) })
    const staging = await addIssue({ title: 'Staging only', firstSeen: ago(DAY) })
    await addEvent(staging, { environment: 'staging', receivedAt: ago(DAY) })

    const result = await preview({ environment: 'production' })
    expect(result.count).toBe(1)
    expect(result.recent.map(({ title, ref }) => [title, ref])).toEqual([['Shipped', shipped]])
    expect(volumeOf(result)).toBe(2)
  })

  test('names all it lists, even an issue that came without a message', async () => {
    const id = await addIssue({ title: '', firstSeen: ago(DAY) })
    await addEvent(id, { receivedAt: ago(DAY) })
    expect((await preview({})).recent).toMatchObject([{ ref: id, title: UNTITLED_EVENT }])
  })

  test('puts each firing on the bar it would have fired on', async () => {
    const id = await addIssue({ firstSeen: ago(2 * DAY) })
    await addEvent(id, { receivedAt: ago(2 * DAY) })
    await addEvent(id, { receivedAt: ago(MIN) })
    const { history } = await preview({})
    expect(history).toMatchObject({ unit: 'events', stepMs: 6 * HOUR })
    expect(history.buckets).toHaveLength(28)
    expect(history.buckets.flatMap((bucket, index) => (bucket.firings ? [index] : []))).toEqual([
      20,
    ])
    expect(history.buckets.at(-1)).toMatchObject({ volume: 1, firings: 0 })
  })

  test('counts a regression by the event that caused it, or the first where it looks', async () => {
    const id = await addIssue({ regressedAt: ago(DAY) })
    await addEvent(id, { environment: 'staging', receivedAt: ago(DAY + 50) })
    await addEvent(id, { environment: 'production', receivedAt: ago(HOUR) })
    const cameBack = async (environment: string) =>
      (await preview({ triggers: ['issue_regressed'], environment })).recent.map(({ at }) => at)
    expect(await cameBack('staging')).toEqual([ago(DAY)])
    expect(await cameBack('production')).toEqual([ago(HOUR)])
    expect(await cameBack('preview')).toEqual([])
  })

  test('an issue that came back within the interval of its first alert counts once', async () => {
    const id = await addIssue({ firstSeen: ago(2 * HOUR), regressedAt: ago(HOUR) })
    await addEvent(id, { receivedAt: ago(2 * HOUR) })
    const both = { triggers: ['new_issue' as const, 'issue_regressed' as const] }
    expect((await preview({ ...both, actionIntervalMinutes: 30 })).count).toBe(2)
    expect((await preview({ ...both, actionIntervalMinutes: 180 })).count).toBe(1)
  })

  test('says which row is the return of an issue that was new the same week', async () => {
    const ref = await addIssue({ firstSeen: ago(3 * DAY), regressedAt: ago(DAY) })
    await addEvent(ref, { receivedAt: ago(3 * DAY) })
    await addEvent(ref, { receivedAt: ago(DAY) })
    const { recent } = await preview({ triggers: ['new_issue', 'issue_regressed'] })
    expect(recent.map((row) => [row.ref, row.isReturn ?? false])).toEqual([
      [ref, true],
      [ref, false],
    ])
  })
})

describe('previewing a rate rule', () => {
  test('leaves archived issues out and says how close the busiest window came', async () => {
    const open = await addIssue({ title: 'Open' })
    const archived = await addIssue({ title: 'Archived', status: 'archived' })
    for (let index = 0; index < 4; index += 1) await addEvent(open, { receivedAt: ago(3 * HOUR) })
    for (let index = 0; index < 9; index += 1) {
      await addEvent(archived, { receivedAt: ago(3 * HOUR) })
    }
    const spike = { triggers: ['issue_frequency' as const] }
    expect(await preview({ ...spike, threshold: 4 })).toMatchObject({
      count: 1,
      peak: 4,
      recent: [{ title: 'Open' }],
    })
    expect(await preview({ ...spike, threshold: 5 })).toMatchObject({ count: 0, peak: 4 })
    expect(await preview({ triggers: ['error_rate'], threshold: 13 })).toMatchObject({
      count: 1,
      peak: 13,
      recent: [{ title: 'shop-1', kind: 'project' }],
    })
  })

  test('says its count is only a minimum when a week held more than it reads', async () => {
    const issueId = await addIssue()
    const event = { projectId: '1', issueId, message: 'boom', payload: {} }
    await db
      .insert(eventTable)
      .values(Array.from({ length: 5_001 }, (_, n) => ({ ...event, receivedAt: ago(n * MIN) })))
    const everyMinute = { triggers: ['issue_frequency' as const], windowMinutes: 1 }
    const daily = await preview({ ...everyMinute, actionIntervalMinutes: 1_440 })
    expect(daily).toMatchObject({ count: 4, isCapped: true })
  })
})

describe('previewing a review rule', () => {
  test('counts each time the verdict changed, over every review in scope', async () => {
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(5 * DAY) })
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(4 * DAY) })
    await addReview({ loopVerdict: 'needs_changes', completedAt: ago(3 * DAY) })
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(2 * DAY) })
    const result = await preview({ triggers: ['needs_human'] })
    expect(result.count).toBe(2)
    expect(result.history.unit).toBe('reviews')
    expect(volumeOf(result)).toBe(4)
    expect(result.recent[0]?.title).toBe('acme/shop#7 · Retry webhooks')
  })

  test('a push that a newer one replaced is not one of the week’s reviews', async () => {
    await addReview({ status: 'superseded', completedAt: ago(2 * DAY) })
    await addReview({ status: 'failed', completedAt: ago(1 * DAY) })
    const result = await preview({ triggers: ['review_failed'] })
    expect(result.count).toBe(1)
    expect(volumeOf(result)).toBe(1)
  })
})
