import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { type IssueLifecycleBody, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { runAlertPass } from '../src/alerts'
import { ingestEvent, setIssueLifecycle } from '../src/mutations'
import { addEvent, addIssue, addProject, ago, MIN, NOW } from './support/alerts'
import { eventually } from './support/eventually'
import { startFakeStudio } from './support/studio'

const TOLD = 'issues/transition'
const studio = startFakeStudio()
const { webBaseUrl } = whiskersEnvConfig.app
const told = () => studio.posts.filter(({ path }) => path === TOLD).map(({ body }) => body)

/** Resolved or archived, and then it happens again. */
async function comesBack(
  decision: Pick<IssueLifecycleBody, 'status' | 'archive'> = { status: 'resolved' },
) {
  const event = (release: string) => ({
    release,
    environment: 'production',
    exception: { values: [{ type: 'TypeError', value: 'boom' }] },
  })
  const first = await ingestEvent('1', event('web@1'))
  const issueIds = [first?.issueId as string]
  await setIssueLifecycle({ projectId: '1', issueIds, ...decision })
  return await ingestEvent('1', event('web@2'))
}

afterAll(() => studio.stop())
afterEach(() => {
  mock.restore()
  whiskersEnvConfig.app.webBaseUrl = webBaseUrl
})
beforeEach(async () => {
  studio.reset()
  await emptyTestDatabase(db)
  await addProject()
})

describe('studio hears that an issue came back', () => {
  test('at once, with what its rules look at, and then not again', async () => {
    const ids = { repositoryId: 9001, repositoryOwnerId: 5, repositoryKnownAs: 'acme/shop' }
    await db.update(projectTable).set(ids)
    const back = await comesBack()
    const once = [
      {
        issueId: back?.issueId,
        projectId: '1',
        kind: 'regressed',
        eventId: back?.id,
        at: back?.receivedAt.toISOString(),
        release: 'web@2',
        title: 'TypeError: boom',
        level: 'error',
        environment: 'production',
        repository: 'acme/shop',
        repositoryOwnerId: 5,
      },
    ]
    await eventually(() => expect(told()).toEqual(once))
    await runAlertPass()
    expect(told()).toEqual(once)
  })

  test('once as well when it was archived for a number of errors', async () => {
    const back = await comesBack({ status: 'archived', archive: { mode: 'events', count: 1 } })
    const once = [{ kind: 'unarchived', eventId: back?.id, release: 'web@2' }]
    await eventually(() => expect(told()).toMatchObject(once))
    await runAlertPass()
    expect(told()).toMatchObject(once)
  })

  test('every minute until it answers, always as the same event', async () => {
    studio.refused = [TOLD]
    const back = await comesBack()
    await eventually(() => expect(told()).toHaveLength(1))
    await runAlertPass()
    studio.refused = []
    await runAlertPass()
    await runAlertPass()
    expect(told().map(({ eventId }) => eventId)).toEqual([back?.id, back?.id, back?.id])
  })

  test('from the next worker, when the one that stored it was stopped before it said so', async () => {
    const regressedAt = ago(5 * MIN)
    const issueId = await addIssue({ regressedAt })
    const cause = crypto.randomUUID()
    await addEvent(issueId, { receivedAt: ago(60 * MIN), release: 'web@1' })
    await addEvent(issueId, { id: cause, receivedAt: regressedAt, release: 'web@2' })
    await addEvent(issueId, { receivedAt: ago(4 * MIN), release: 'web@3' })
    await runAlertPass(NOW)
    expect(told()).toMatchObject([
      { issueId, kind: 'regressed', eventId: cause, release: 'web@2', repository: 'acme/shop' },
    ])
  })

  test('also of an archive that ran out, in the order things happened, 15 minutes back', async () => {
    const back = async (patch: Parameters<typeof addIssue>[0], minutes: number) => {
      const issueId = await addIssue(patch)
      await addEvent(issueId, { receivedAt: ago(minutes * MIN) })
      return issueId
    }
    const later = await back({ regressedAt: ago(2 * MIN) }, 2)
    const earlier = await back({ unarchivedAt: ago(14 * MIN) }, 14)
    await back({ regressedAt: ago(16 * MIN) }, 16)
    await runAlertPass(NOW)
    expect(told().map(({ issueId, kind }) => [issueId, kind])).toEqual([
      [earlier, 'unarchived'],
      [later, 'regressed'],
    ])
  })

  test('one that is away is asked once a minute, however much there is to say', async () => {
    for (const minutes of [3, 2, 1]) {
      const issueId = await addIssue({ regressedAt: ago(minutes * MIN) })
      await addEvent(issueId, { receivedAt: ago(minutes * MIN) })
    }
    whiskersEnvConfig.app.webBaseUrl = 'http://127.0.0.1:1'
    const asked = spyOn(globalThis, 'fetch')
    await runAlertPass(NOW)
    const paths = asked.mock.calls.map(([url]) => String(url).split('/api/internal/')[1])
    expect(paths.filter((path) => path === TOLD)).toHaveLength(1)
    whiskersEnvConfig.app.webBaseUrl = webBaseUrl
    await runAlertPass(NOW)
    expect(told()).toHaveLength(3)
  })
})
