import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  deployTable,
  eventTable,
  issueTable,
  logLineTable,
  projectTable,
  releaseTable,
  spanTable,
  TEST_EVENT_FINGERPRINT,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { ingestEvent } from '../src/mutations/tracker'
import { getSuspectCommits } from '../src/queries/releases'
import { getProjectSummary, getProjects } from '../src/queries/tracker'
import { ingestLogs, ingestSpans } from '../src/telemetry'
import { testEventOf } from '../src/tracker/test-event'

const MIGRATIONS = `${import.meta.dir}/../../repository/src/db/drizzle`

const LOG = {
  service: 'api',
  level: 'INFO',
  severity: 9,
  message: 'hello',
  attributes: {},
  traceId: null,
  spanId: null,
  timestamp: new Date('2026-01-01T00:00:00Z'),
}
const SPAN = {
  traceId: 't'.repeat(32),
  spanId: 's'.repeat(16),
  parentSpanId: null,
  service: 'api',
  name: 'GET /',
  kind: 2,
  status: 'ok' as const,
  startTime: new Date('2026-01-01T00:00:00Z'),
  durationMs: 3,
  attributes: {},
  events: [],
}

/** The write is fire-and-forget, so a test waits for the row instead of the call. */
async function settled(id: string, field: 'lastEventAt' | 'lastLogAt' | 'lastSpanAt') {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const project = await getProjectSummary(id)
    if (project?.[field]) return project
    await Bun.sleep(10)
  }
  throw new Error(`${field} was never written`)
}

beforeEach(() => emptyTestDatabase(db))

describe('when a project last sent something', () => {
  test('errors, logs and traces each leave their own mark, by arrival', async () => {
    const before = Date.now()
    await db.insert(projectTable).values(['e', 'l', 's'].map((id) => ({ id, name: id })))
    await ingestEvent('e', { event_id: 'a'.repeat(32), message: 'Boom' })
    await ingestLogs('l', [LOG])
    await ingestSpans('s', [SPAN])

    const errors = await settled('e', 'lastEventAt')
    expect(errors.lastEventAt?.getTime()).toBeGreaterThanOrEqual(before)
    expect(errors).toMatchObject({ lastLogAt: null, lastSpanAt: null, issues: 1, openIssues: 1 })
    const logs = await settled('l', 'lastLogAt')
    expect(logs.lastLogAt?.getTime()).toBeGreaterThanOrEqual(before)
    expect(logs.lastEventAt).toBeNull()
    expect((await settled('s', 'lastSpanAt')).lastSpanAt?.getTime()).toBeGreaterThanOrEqual(before)
  })

  test('the test event the console sends lands, but the app has still sent nothing', async () => {
    await db.insert(projectTable).values(['tested', 'app'].map((id) => ({ id, name: id })))
    await ingestEvent('tested', testEventOf(new Date()))
    await ingestEvent('app', { event_id: 'b'.repeat(32), message: 'Boom' })
    await settled('app', 'lastEventAt')
    expect(await getProjectSummary('tested')).toMatchObject({ issues: 1, lastEventAt: null })
  })

  test('an empty batch is not a sign of life', async () => {
    const [empty, full] = [crypto.randomUUID(), crypto.randomUUID()]
    await db.insert(projectTable).values([empty, full].map((id) => ({ id, name: id })))
    await ingestLogs(empty, [])
    await ingestLogs(full, [LOG])
    await settled(full, 'lastLogAt')
    expect((await getProjectSummary(empty))?.lastLogAt).toBeNull()
  })

  test('one kind does not hold back the first of another', async () => {
    const id = crypto.randomUUID()
    await db.insert(projectTable).values({ id, name: id })
    await ingestEvent(id, { event_id: 'c'.repeat(32), message: 'Boom' })
    await ingestLogs(id, [LOG])
    await ingestSpans(id, [SPAN])
    for (const field of ['lastEventAt', 'lastLogAt', 'lastSpanAt'] as const) {
      expect(await settled(id, field)).toHaveProperty(field, expect.any(Date))
    }
  })

  test('open issues are counted apart from all of them', async () => {
    await db.insert(projectTable).values({ id: 'web', name: 'web' })
    await db.insert(issueTable).values(
      (['unresolved', 'resolved', 'archived'] as const).map((status) => ({
        projectId: 'web',
        fingerprint: status,
        title: status,
        status,
      })),
    )
    expect(await getProjects()).toMatchObject([{ id: 'web', issues: 3, openIssues: 1 }])
  })
})

describe('the migration over a database that already holds rows', () => {
  async function statements(column = 'last_event_at'): Promise<string[]> {
    for await (const file of new Bun.Glob('*.sql').scan(MIGRATIONS)) {
      const text = await Bun.file(`${MIGRATIONS}/${file}`).text()
      if (text.includes(`ADD COLUMN "${column}"`)) return text.split('--> statement-breakpoint')
    }
    throw new Error(`no migration adds ${column}`)
  }
  async function runDataStatements(): Promise<void> {
    for (const statement of await statements()) {
      if (/ALTER TABLE|CREATE INDEX|LOCK TABLE/.test(statement)) continue
      await db.execute(sql.raw(statement))
    }
  }
  const at = new Date('2026-05-01T10:00:00Z')

  async function addIssueWithEvent(projectId: string, fingerprint: string, release: string) {
    const [issue] = await db
      .insert(issueTable)
      .values({
        projectId,
        fingerprint,
        title: fingerprint,
        firstRelease: release,
        lastRelease: release,
        lastSeen: at,
      })
      .returning({ id: issueTable.id })
    const issueId = issue?.id as string
    await db.insert(eventTable).values({
      projectId,
      issueId,
      message: fingerprint,
      release,
      payload: {},
      receivedAt: at,
    })
    return issueId
  }

  // One session is all the test database has, so the deadlocks themselves cannot be shown here.
  test('first of all it stops the worker still running at the table each of its writes starts in', async () => {
    const [first] = await statements()
    expect(first).toContain(
      'LOCK TABLE "project", "issue", "log_line", "span" IN SHARE ROW EXCLUSIVE MODE',
    )
  })

  test('what a deploy runs before it, in the same transaction, starts where deleting a project does', async () => {
    const [first] = await statements('first_release')
    expect(first).toContain('LOCK TABLE "project" IN SHARE ROW EXCLUSIVE MODE')
  })

  test('one that changes projects and issues waits at the project alone: ingest reads an issue first', async () => {
    const [first] = await statements('unarchived_at')
    expect(first).toContain('LOCK TABLE "project" IN SHARE ROW EXCLUSIVE MODE')
  })

  test('every project starts with the newest row of each kind it still has', async () => {
    await db.insert(projectTable).values([
      { id: 'busy', name: 'busy' },
      { id: 'silent', name: 'silent' },
      { id: 'tested', name: 'tested' },
    ])
    await addIssueWithEvent('busy', 'boom', '1.0')
    await addIssueWithEvent('tested', TEST_EVENT_FINGERPRINT, 'test')
    await db.insert(logLineTable).values({ ...LOG, projectId: 'busy', receivedAt: at })
    await db.insert(spanTable).values({ ...SPAN, projectId: 'busy', startTime: at })
    await runDataStatements()
    expect(await getProjectSummary('busy')).toMatchObject({
      lastEventAt: at,
      lastLogAt: at,
      lastSpanAt: at,
    })
    expect(await getProjectSummary('silent')).toMatchObject({ lastEventAt: null, lastLogAt: null })
    expect(await getProjectSummary('tested')).toMatchObject({ lastEventAt: null, issues: 1 })
  })

  test('an app whose events are past retention still has a last one', async () => {
    await db.insert(projectTable).values({ id: 'old', name: 'old' })
    await addIssueWithEvent('old', 'boom', '1.0')
    await db.delete(eventTable)
    await runDataStatements()
    expect(await getProjectSummary('old')).toMatchObject({ lastEventAt: at })
  })

  test('drops the release only a test event named, and no other release called test', async () => {
    await db
      .insert(projectTable)
      .values(['synthetic', 'real', 'deployed'].map((id) => ({ id, name: id })))
    const releases = await db
      .insert(releaseTable)
      .values([
        { projectId: 'synthetic', version: 'test' },
        { projectId: 'synthetic', version: '1.0' },
        { projectId: 'real', version: 'test' },
        { projectId: 'deployed', version: 'test' },
      ])
      .returning()
    await addIssueWithEvent('synthetic', TEST_EVENT_FINGERPRINT, 'test')
    await addIssueWithEvent('real', TEST_EVENT_FINGERPRINT, 'test')
    await addIssueWithEvent('real', 'boom', 'test')
    const deployed = releases.find((release) => release.projectId === 'deployed')
    await db
      .insert(deployTable)
      .values({ releaseId: deployed?.id as string, environment: 'production' })

    await runDataStatements()
    const kept = await db.select().from(releaseTable)
    expect(kept.map((release) => `${release.projectId} ${release.version}`).sort()).toEqual([
      'deployed test',
      'real test',
      'synthetic 1.0',
    ])
  })

  test('the issue an old test event made leads to no release that is gone', async () => {
    await db.insert(projectTable).values({ id: 'tested', name: 'tested' })
    await db.insert(releaseTable).values({ projectId: 'tested', version: 'test' })
    const issueId = await addIssueWithEvent('tested', TEST_EVENT_FINGERPRINT, 'test')
    expect(await getSuspectCommits(issueId)).toMatchObject({ version: 'test' })

    await runDataStatements()
    expect(await getSuspectCommits(issueId)).toMatchObject({ version: null })
    const { firstRelease, lastRelease } = issueTable
    expect(await db.select({ firstRelease, lastRelease }).from(issueTable)).toEqual([
      { firstRelease: null, lastRelease: null },
    ])
  })
})
