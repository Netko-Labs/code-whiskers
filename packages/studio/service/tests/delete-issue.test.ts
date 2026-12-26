import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  alertFiring,
  triageActivity,
  triageComment,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { sql } from 'drizzle-orm'
import { fireAlertRule } from '../src/alerts'
import { sweepIssues } from '../src/issue-mirror/loop'
import {
  addTriageComment,
  assignTriageItem,
  deleteIssue,
  recordTriageDecision,
} from '../src/mutations'
import { getRecentTriageActivity } from '../src/queries'
import { realtimeBus } from '../src/realtime'
import { addOrganizations, addRule, alertAbout } from './support/alerts'

const ISSUE = '6762076c-880a-40ba-ac33-2830f16207d5'
const OTHER = 'b1d5f6f0-7a55-4c0e-9d53-2f3f8f6f7a11'
const doomed = { scope: 'project:p1', issueId: ISSUE }
const TABLES = [triageState, triageComment, triageActivity, alertFiring]
const sweepInAMinute = () => sweepIssues(new Date(Date.now() + 61_000))

let isAway = false
let answers: Response[] = []
const asked: unknown[] = []
const told: string[][] = []
const unsubscribe = realtimeBus.subscribe((topics) => told.push(topics))
const whiskers = Bun.serve({
  port: 0,
  fetch: async (request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/health') return Response.json({ status: isAway ? 'degraded' : 'ok' })
    if (pathname === '/internal/issues/lifecycle') return Response.json({ issues: [] })
    // What an earlier file left running in this process may still ask something else.
    if (pathname !== '/internal/issues/delete') return new Response(null, { status: 404 })
    asked.push(await request.json())
    return answers.shift() ?? Response.json({ deleted: true })
  },
})
const before = { ...studioEnvConfig.whiskers }

/** Decided, handed over, talked about and alerted on, each with the words of the error. */
async function isTalkedAbout(issueId: string, words: string): Promise<void> {
  const item = { scope: doomed.scope, itemKind: 'issue', itemRef: issueId } as const
  await recordTriageDecision('juan', { ...item, status: 'archived', note: words })
  await assignTriageItem('juan', { ...item, assigneeUserId: 'juan' })
  await addTriageComment('juan', { ...item, body: words })
  await fireAlertRule(await addRule(), alertAbout(issueId, { text: words }))
}

/** How many rows of each table say it. */
const rowsWith = async (words: string) =>
  await Promise.all(
    TABLES.map(async (table) => (await db.select().from(table)).map((row) => JSON.stringify(row))),
  ).then((tables) => tables.map((rows) => rows.filter((row) => row.includes(words)).length))

beforeEach(async () => {
  Object.assign(studioEnvConfig.whiskers, { url: whiskers.url.href, internalToken: 'delete-test' })
  isAway = false
  answers = []
  asked.length = 0
  await emptyTestDatabase(db)
  await addOrganizations()
  await isTalkedAbout(ISSUE, 'hunter2')
  await isTalkedAbout(OTHER, 'swordfish')
})
afterAll(() => {
  Object.assign(studioEnvConfig.whiskers, before)
  unsubscribe()
  return whiskers.stop(true)
})

describe('a deleted issue', () => {
  test('takes along what was decided, said and alerted about it, and nothing of another', async () => {
    const others = await rowsWith(OTHER)
    expect(await rowsWith('hunter2')).toEqual([1, 1, 0, 1])
    expect(await deleteIssue('juan', doomed)).toBe('gone')
    expect(asked).toEqual([{ projectId: 'p1', issueId: ISSUE }])
    expect(await rowsWith('hunter2')).toEqual([0, 0, 0, 0])
    expect(told.at(-1)).toEqual(['issues', 'triage', 'alerts'])

    await sweepInAMinute()
    expect(await rowsWith(ISSUE)).toEqual([0, 0, 0, 0])
    expect(await rowsWith(OTHER)).toEqual(others)
    expect(await rowsWith('swordfish')).toEqual([1, 1, 0, 1])
  })

  test('leaves the count in an alert about its project, and none of the names', async () => {
    const text = 'Over the threshold of 50.\n80 × TypeError: hunter2\n9 × Another'
    const busy = { trigger: 'error_rate', subject: { kind: 'project', ref: 'p1' }, text }
    await fireAlertRule(await addRule({ triggers: ['error_rate'] }), alertAbout('p1', busy))
    await deleteIssue('juan', doomed)
    const kept = (await db.select().from(alertFiring)).map((firing) => firing.text)
    expect(kept.sort()).toEqual(['Over the threshold of 50.', 'swordfish'])
  })

  test('is not in the feed, and takes what was written in the same second a minute later', async () => {
    await deleteIssue('juan', doomed)
    const kinds = (await getRecentTriageActivity('juan', 50)).map(({ itemRef }) => itemRef)
    expect(new Set(kinds)).toEqual(new Set([OTHER]))

    await isTalkedAbout(ISSUE, 'hunter2')
    await sweepIssues()
    expect(await rowsWith('hunter2')).toEqual([1, 1, 0, 1])
    await sweepInAMinute()
    expect(await rowsWith(ISSUE)).toEqual([0, 0, 0, 0])
  })

  test('is gone for each of two people who delete it at once', async () => {
    answers = [Response.json({ deleted: true }), Response.json({ deleted: false })]
    const both = [deleteIssue('juan', doomed), deleteIssue('ana', doomed)]
    expect(await Promise.all(both)).toEqual(['gone', 'gone'])
  })
})

describe('nothing by halves', () => {
  test('whiskers is away: nothing is deleted, now or later', async () => {
    const everything = await rowsWith(ISSUE)
    isAway = true
    expect(await deleteIssue('juan', doomed)).toBe('away')
    isAway = false
    await sweepInAMinute()
    expect(await rowsWith(ISSUE)).toEqual(everything)
    expect(asked).toEqual([])
  })

  test('the answer gets lost: the sweep asks again until there is one', async () => {
    answers = [new Response('cut', { status: 502 }), new Response('cut', { status: 502 })]
    expect(await deleteIssue('juan', doomed)).toBe('going')
    await sweepInAMinute()
    expect(await rowsWith('hunter2')).toEqual([1, 1, 0, 1])
    await sweepInAMinute()
    expect(await rowsWith(ISSUE)).toEqual([0, 0, 0, 0])
    expect(asked).toHaveLength(3)
  })

  test("studio's database gives up in between: the sweep takes the rest", async () => {
    await db.execute(sql`create function refuse() returns trigger language plpgsql as $$
      begin raise exception 'refused'; end $$`)
    await db.execute(sql`create trigger refused before delete on alert_firing
      for each row execute function refuse()`)
    expect(await deleteIssue('juan', doomed)).toBe('going')
    expect(await rowsWith('hunter2')).toEqual([1, 1, 0, 1])
    await db.execute(sql`drop function refuse cascade`)
    await sweepInAMinute()
    expect(await rowsWith(ISSUE)).toEqual([0, 0, 0, 0])
  })
})

describe('who deletes an issue', () => {
  test('is somebody with access: anybody else changes nothing', async () => {
    await db.insert(user).values({ id: 'eve', name: 'eve', email: 'eve@elsewhere.test' })
    const everything = await rowsWith(ISSUE)
    expect(await deleteIssue('eve', doomed)).toBe('forbidden')
    expect(await rowsWith(ISSUE)).toEqual(everything)
    expect(asked).toEqual([])
  })

  test('is in the log, by id, with the issue and its project and without their words', async () => {
    const lines: unknown[] = []
    const logger = { ...(await import('@code-whiskers/logger')) }
    const note = (about: unknown) => lines.push(about)
    mock.module('@code-whiskers/logger', () => ({
      createLogger: () => ({ info: note, warn: note }),
    }))
    // A copy of its own: the module that is loaded already has its logger.
    const Copy = '../src/mutations/triage/delete-issue.ts?logged'
    const logged: typeof import('../src/mutations/triage/delete-issue') = await import(Copy)
    mock.module('@code-whiskers/logger', () => logger)

    await logged.deleteIssue('juan', doomed)
    expect(lines).toEqual([{ userId: 'juan', projectId: 'p1', issueId: ISSUE }])
  })
})
