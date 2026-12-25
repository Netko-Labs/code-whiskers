import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eventTable, issueTable, type SentryEvent } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq, sql } from 'drizzle-orm'
import { evaluateRule, runAlertPass } from '../src/alerts'
import { deleteIssue, ingestEvent, setIssueLifecycle } from '../src/mutations'
import { getRelease } from '../src/queries'
import * as realtime from '../src/realtime/announce'
import { addProject, MIN, rule } from './support/alerts'
import { eventually } from './support/eventually'
import { startFakeStudio } from './support/studio'

const SECRET = 'hunter2 of Mina Okafor'
const [SHOP, OTHER] = ['1', '2']
const CAME_BACK = 'issues/transition'
const studio = startFakeStudio()

const boom = (value = SECRET, release = 'shop@1') => ({
  release,
  environment: 'production',
  exception: { values: [{ type: 'TypeError', value }] },
})

async function issueOf(projectId: string, event: SentryEvent = boom()): Promise<string> {
  const stored = await ingestEvent(projectId, event)
  if (!stored) throw new Error('the event was not stored')
  return stored.issueId
}

const issues = () => db.select().from(issueTable).orderBy(issueTable.firstSeen)
const eventsOf = (issueId: string) => db.$count(eventTable, eq(eventTable.issueId, issueId))

/** Stands in for a worker that is stopped, or a Postgres that gives up, halfway through. */
async function breaksOff(issueId: string): Promise<void> {
  await db.execute(sql`create function refuse_deletion() returns trigger language plpgsql as $$
    begin raise exception 'refused'; end $$`)
  await db.execute(sql`create trigger refused before delete on issue
    for each row execute function refuse_deletion()`)
  try {
    await expect(deleteIssue({ projectId: SHOP, issueId })).rejects.toThrow()
  } finally {
    await db.execute(sql`drop function refuse_deletion cascade`)
  }
}

afterAll(() => studio.stop())
beforeEach(async () => {
  studio.reset()
  await emptyTestDatabase(db)
  await addProject(SHOP)
  await addProject(OTHER)
})

describe('deleting an issue', () => {
  test('takes its events along, and leaves every other issue alone', async () => {
    const id = await issueOf(SHOP)
    await issueOf(SHOP)
    const others = [await issueOf(SHOP, boom('another one')), await issueOf(OTHER)]

    expect(await deleteIssue({ projectId: SHOP, issueId: id })).toBe(true)
    expect((await issues()).map((issue) => issue.id)).toEqual(others)
    expect(await eventsOf(id)).toBe(0)
    for (const other of others) expect(await eventsOf(other)).toBe(1)
    expect(await deleteIssue({ projectId: SHOP, issueId: id })).toBe(false)
  })

  test('is told to every open console, where a log pattern may have pointed to it', async () => {
    const issue = { projectId: SHOP, issueId: await issueOf(SHOP) }
    const announce = spyOn(realtime, 'announce').mockImplementation(() => {})
    await deleteIssue(issue)
    expect(announce.mock.calls).toEqual([['issues'], ['logs']])
    announce.mockRestore()
  })

  test('two people at once delete it together, and both hear that it is gone', async () => {
    const issue = { projectId: SHOP, issueId: await issueOf(SHOP) }
    expect(await Promise.all([deleteIssue(issue), deleteIssue(issue)])).toEqual([true, true])
    expect(await issues()).toEqual([])
    expect(await deleteIssue(issue)).toBe(false)
  })

  test('is for the project it is asked for: the issue of another one stays as it is', async () => {
    const id = await issueOf(OTHER)
    const before = await issues()
    expect(await deleteIssue({ projectId: SHOP, issueId: id })).toBe(false)
    expect(await issues()).toEqual(before)
  })
})

describe('the same error afterwards', () => {
  test('is a new issue of the release it comes in, and not one that came back', async () => {
    const id = await issueOf(SHOP)
    await setIssueLifecycle({ projectId: SHOP, issueIds: [id], status: 'resolved' })
    await deleteIssue({ projectId: SHOP, issueId: id })

    const at = new Date()
    const again = await issueOf(SHOP, boom(SECRET, 'shop@2'))
    expect(await issues()).toMatchObject([
      { id: again, status: 'unresolved', eventCount: 1, firstRelease: 'shop@2', regressedAt: null },
    ])
    expect((await issues())[0]?.firstSeen.getTime()).toBeGreaterThanOrEqual(at.getTime())
    const newIn = async (version: string) =>
      (await getRelease({ projectId: SHOP, version }))?.newIssues.map((issue) => issue.id)
    expect(await newIn('shop@2')).toEqual([again])

    const now = new Date(Date.now() + 1_000)
    const news = rule({ lastEvaluatedAt: new Date(now.getTime() - MIN).toISOString() })
    expect((await evaluateRule(news, now)).firings.map(({ subject }) => subject.ref)).toEqual([
      again,
    ])
    expect(studio.paths()).not.toContain(CAME_BACK)
  })
})

describe('a deletion that breaks off halfway', () => {
  test('has given up its words and its place, and asking again finishes it', async () => {
    const id = await issueOf(SHOP)
    await breaksOff(id)
    const [left] = await issues()
    expect(JSON.stringify(left)).not.toContain('hunter2')
    expect(left?.status).toBe('archived')
    const again = await issueOf(SHOP)
    expect(again).not.toBe(id)

    expect(await deleteIssue({ projectId: SHOP, issueId: id })).toBe(true)
    expect((await issues()).map((issue) => issue.id)).toEqual([again])
  })

  test('is no issue any more to whoever decides about it', async () => {
    const id = await issueOf(SHOP)
    await breaksOff(id)
    const about = { projectId: SHOP, issueIds: [id] }
    expect(await setIssueLifecycle({ ...about, status: 'unresolved' })).toEqual([])
    expect((await issues())[0]?.status).toBe('archived')
  })

  test('does not keep the next one of that project from going', async () => {
    for (const secret of ['one', 'another']) await breaksOff(await issueOf(SHOP, boom(secret)))
    expect((await issues()).map((issue) => issue.title)).toEqual(['Deleted issue', 'Deleted issue'])
  })

  test('stands under a name that no app can have given to an error of its own', async () => {
    const [one, other] = [await issueOf(SHOP, boom('one')), await issueOf(SHOP, boom('other'))]
    await breaksOff(one)
    const name = (await issues()).find(({ id }) => id === one)?.fingerprint ?? ''
    await issueOf(SHOP, { ...boom(), fingerprint: [name.replace(one, other)] })
    expect(await deleteIssue({ projectId: SHOP, issueId: other })).toBe(true)
  })

  test('is not told to studio as an issue that came back', async () => {
    const id = await issueOf(SHOP)
    await setIssueLifecycle({ projectId: SHOP, issueIds: [id], status: 'resolved' })
    studio.refused.push(CAME_BACK)
    await issueOf(SHOP)
    await eventually(() => expect(studio.paths()).toContain(CAME_BACK))
    studio.reset()

    await breaksOff(id)
    await runAlertPass()
    expect(studio.paths()).not.toContain(CAME_BACK)
  })
})
