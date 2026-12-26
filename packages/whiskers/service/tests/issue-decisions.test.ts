import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  type IssueLifecycleBody,
  projectTable,
  type SentryEvent,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { recordDeploy } from '../src/mutations/releases'
import { insertProject } from '../src/mutations/tracker/create-project'
import { ingestEvent } from '../src/mutations/tracker/ingest-event'
import { setIssueLifecycle } from '../src/mutations/tracker/set-issue-lifecycle'
import { getIssue } from '../src/queries/tracker/get-issue'

const [WEB, API] = ['41', '42']
const MINUTE = 60 * 1000
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE)

async function send(release: string | null, projectId: string = WEB): Promise<string> {
  const event: SentryEvent = {
    exception: { values: [{ type: 'Error', value: 'boom' }] },
    ...(release && { release }),
  }
  const stored = await ingestEvent(projectId, event)
  if (!stored) throw new Error('the event was not stored')
  return stored.issueId
}

/** A moment on, so that no deploy shares its millisecond with the decision before it. */
async function deploy(version: string, deployedAt?: Date) {
  await Bun.sleep(2)
  const [project] = await db.select().from(projectTable).where(eq(projectTable.id, WEB))
  if (!project) throw new Error('no project')
  await recordDeploy(project, { version, environment: 'production', deployedAt })
}

async function decide(
  issueId: string,
  decision: Omit<IssueLifecycleBody, 'projectId' | 'issueIds'>,
  projectId: string = WEB,
) {
  const [row] = await setIssueLifecycle({ projectId, issueIds: [issueId], ...decision })
  return row
}

const NEXT_RELEASE = { status: 'resolved', resolve: { mode: 'next_release' } } as const
const REOPEN = { status: 'unresolved' } as const

const issueOf = async (issueId: string) => (await getIssue(issueId, '24h'))?.issue

/** The decision a minute after the fact, as a person would make it. */
const heldBy = (issueId: string, issue: Awaited<ReturnType<typeof issueOf>>) => ({
  issueId,
  resolvedAt: issue?.resolvedAt ?? null,
  resolvedInRelease: issue?.resolvedInRelease ?? null,
  archiveUntilEvents: issue?.archiveUntilEvents ?? null,
  archiveUntilUsers: issue?.archiveUntilUsers ?? null,
})

beforeEach(async () => {
  await emptyTestDatabase(db)
  for (const [i, id] of [WEB, API].entries()) {
    await insertProject({ id, name: id, publicKey: `${i}`.repeat(32) })
  }
})

describe('resolved in the next release', () => {
  test('a release that was out before the resolve is not the next one, however late it fails', async () => {
    const issueId = await send('web@1')
    await deploy('web@2', ago(5))
    await decide(issueId, NEXT_RELEASE)
    await send('web@2')
    expect(await issueOf(issueId)).toMatchObject({ status: 'resolved', regressedAt: null })
  })

  test('one deployed after it is, from its first error on', async () => {
    const issueId = await send('web@1')
    await decide(issueId, NEXT_RELEASE)
    await deploy('web@2')
    await send('web@2')
    expect(await issueOf(issueId)).toMatchObject({
      status: 'unresolved',
      badges: ['new', 'regressed'],
    })
  })
})

describe('the release a resolve waits to be followed', () => {
  test('is the newest one out, also when an old client failed last', async () => {
    const issueId = await send('web@1')
    await deploy('web@2')
    await send('web@1')
    expect(await decide(issueId, NEXT_RELEASE)).toMatchObject({
      lastRelease: 'web@1',
      resolvedInRelease: 'web@2',
    })
  })

  test('is none where the events name none, whatever was deployed', async () => {
    const issueId = await send(null)
    await deploy('web@2')
    expect(await decide(issueId, NEXT_RELEASE)).toMatchObject({ resolvedInRelease: null })
  })
})

describe('undoing a reopen', () => {
  test('a release that shipped since the resolve still counts as the next one', async () => {
    const issueId = await send('web@1')
    await decide(issueId, NEXT_RELEASE)
    const before = await issueOf(issueId)
    await deploy('web@2')
    await decide(issueId, REOPEN)
    await decide(issueId, { ...NEXT_RELEASE, restore: [heldBy(issueId, before)] })
    expect(await issueOf(issueId)).toEqual(before)
    await send('web@2')
    expect(await issueOf(issueId)).toMatchObject({ status: 'unresolved' })
  })

  test('an archive waits for the count it waited for, not for as many again', async () => {
    const issueId = await send(null)
    await decide(issueId, { status: 'archived', archive: { mode: 'events', count: 10 } })
    const before = await issueOf(issueId)
    expect(before?.archiveUntilEvents).toBe(11)
    await decide(issueId, REOPEN)
    await send(null)
    const row = await decide(issueId, {
      status: 'archived',
      archive: { mode: 'events', count: 10 },
      restore: [heldBy(issueId, before)],
    })
    expect(row).toMatchObject({ status: 'archived', archiveUntilEvents: 11, eventCount: 2 })
  })

  test('reaches no issue but the ones named in the authorized project', async () => {
    const [mine, theirs] = [await send('web@1'), await send('api@1', API)]
    const before = await issueOf(theirs)
    const [row, ...others] = await setIssueLifecycle({
      projectId: WEB,
      issueIds: [mine, theirs],
      ...NEXT_RELEASE,
      restore: [
        { issueId: theirs, resolvedAt: ago(9), resolvedInRelease: 'api@0' },
        { issueId: mine, resolvedAt: ago(9), resolvedInRelease: 'web@0' },
      ],
    })
    expect([row?.id, others]).toEqual([mine, []])
    expect(row).toMatchObject({ resolvedInRelease: 'web@0' })
    expect(await issueOf(theirs)).toEqual(before)
  })

  test('never dates a resolve ahead of now, where no release could be the next one', async () => {
    const issueId = await send('web@1')
    const row = await decide(issueId, {
      ...NEXT_RELEASE,
      restore: [{ issueId, resolvedAt: ago(-60), resolvedInRelease: 'web@1' }],
    })
    expect(row?.resolvedAt?.getTime()).toBeLessThanOrEqual(Date.now())
  })
})
