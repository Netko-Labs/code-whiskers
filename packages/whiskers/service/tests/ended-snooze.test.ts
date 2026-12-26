import { afterAll, beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eventTable, IssueListQuerySchema, issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { runAlertPass } from '../src/alerts'
import { getIssues } from '../src/queries'
import { addEvent, addIssue, addProject, DAY, HOUR, MIN } from './support/alerts'
import { startFakeStudio } from './support/studio'

const TOLD = 'issues/transition'
const studio = startFakeStudio()
const told = () => studio.posts.filter(({ path }) => path === TOLD).map(({ body }) => body)

const before = (now: Date, ms: number) => new Date(now.getTime() - ms)

/** Last seen days before it was put off, and not once since. */
async function addSnoozed(until: Date, patch: Partial<typeof issueTable.$inferInsert> = {}) {
  const lastSeen = before(until, 9 * DAY)
  const issueId = await addIssue({
    status: 'archived',
    archivedUntil: until,
    firstSeen: before(until, 30 * DAY),
    lastSeen,
    ...patch,
  })
  await addEvent(issueId, { receivedAt: lastSeen, release: 'web@1' })
  return issueId
}

const stored = async (id: string) =>
  (await db.select().from(issueTable).where(eq(issueTable.id, id)))[0]

const waiting = async () =>
  (await getIssues({ query: IssueListQuerySchema.parse({ attention: 'true' }) }))?.issues

afterAll(() => studio.stop())
beforeEach(async () => {
  studio.reset()
  await emptyTestDatabase(db)
  await addProject()
})

test('an issue is back when its snooze is over, also when it did not happen again', async () => {
  const now = new Date()
  const id = await addSnoozed(before(now, MIN / 2))
  expect(await waiting()).toEqual([])
  await runAlertPass(now)
  expect(await stored(id)).toMatchObject({
    status: 'unresolved',
    archivedUntil: null,
    unarchivedAt: now,
  })
  expect(await waiting()).toMatchObject([{ id, isReturned: true }])
})

test('studio hears of it once, as of something no event did', async () => {
  const now = new Date()
  const issueId = await addSnoozed(before(now, MIN / 2))
  studio.refused = [TOLD]
  await runAlertPass(now)
  studio.refused = []
  await runAlertPass(new Date(now.getTime() + MIN))
  await runAlertPass(new Date(now.getTime() + 2 * MIN))
  const back = { issueId, kind: 'unarchived', eventId: null, release: null, at: now.toISOString() }
  expect(told()).toMatchObject([back, back])
  expect(told()[0]).toMatchObject({ projectId: '1', level: 'error', repository: 'acme/shop' })
})

test('studio hears of one whose events are all deleted by then', async () => {
  const now = new Date()
  const issueId = await addSnoozed(before(now, MIN / 2), { title: 'RangeError in pricing' })
  await db.delete(eventTable)
  await runAlertPass(now)
  await runAlertPass(new Date(now.getTime() + MIN))
  expect(told()).toMatchObject([
    {
      issueId,
      projectId: '1',
      kind: 'unarchived',
      eventId: null,
      at: now.toISOString(),
      title: 'RangeError in pricing',
      level: 'error',
    },
  ])
})

test('studio away does not keep it from coming back', async () => {
  const now = new Date()
  const id = await addSnoozed(before(now, MIN / 2))
  studio.isAway = true
  await runAlertPass(now).catch(() => undefined)
  expect(await stored(id)).toMatchObject({ status: 'unresolved' })
})

test('what waits for something else stays put away', async () => {
  const now = new Date()
  const over = before(now, HOUR)
  const others = [
    { archivedUntil: new Date(now.getTime() + MIN) },
    { archivedUntil: null },
    { archivedUntil: null, archiveUntilEvents: 5 },
    { status: 'resolved', archivedUntil: null } as const,
  ]
  const ids = await Promise.all(others.map((patch) => addSnoozed(over, patch)))
  const kept = await Promise.all(ids.map(stored))
  await runAlertPass(now)
  expect(await Promise.all(ids.map(stored))).toEqual(kept)
  expect(told()).toEqual([])
})
