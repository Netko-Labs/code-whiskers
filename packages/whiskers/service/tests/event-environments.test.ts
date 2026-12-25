import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { insertProject } from '../src/mutations/tracker/create-project'
import { ingestEvent } from '../src/mutations/tracker/ingest-event'
import { ENVIRONMENT_LIMIT } from '../src/queries/tracker/constants'
import { getEventEnvironments } from '../src/queries/tracker/get-event-environments'
import { testEventOf } from '../src/tracker'

const [WEB, API, EMPTY] = ['41', '42', '43']

const send = (projectId: string, event: SentryEvent = {}) =>
  ingestEvent(projectId, { message: 'boom', ...event })

beforeEach(async () => {
  await emptyTestDatabase(db)
  for (const [i, id] of [WEB, API, EMPTY].entries()) {
    await insertProject({ id, name: id, publicKey: `${i}`.repeat(32) })
  }
})

describe('getEventEnvironments', () => {
  beforeEach(async () => {
    await send(WEB, { environment: 'production', release: 'web@1' })
    await send(WEB, { environment: 'staging', release: 'web@1' })
    await send(WEB, { environment: 'production' })
    await send(API, { environment: 'preview' })
    await send(API)
  })

  const named = async (projectIds?: string[]) =>
    (await getEventEnvironments(projectIds)).environments

  test('names each one once, with or without a release', async () => {
    expect(await named()).toEqual(['preview', 'production', 'staging'])
  })

  test('stays inside the projects asked for', async () => {
    expect(await named([WEB])).toEqual(['production', 'staging'])
    expect(await named([API, EMPTY])).toEqual(['preview'])
    expect(await getEventEnvironments([])).toEqual({ environments: [], projects: [] })
  })

  test('a project that makes names up without end leaves room for the others', async () => {
    await db.execute(sql`
      insert into event (id, issue_id, project_id, message, payload, received_at, environment)
      select gen_random_uuid(), issue_id, project_id, message, payload, received_at, 'made-up-' || n
      from event, generate_series(1, ${ENVIRONMENT_LIMIT + 1}) n where environment = 'staging'`)
    const { environments, projects } = await getEventEnvironments()
    expect(environments.length).toBeLessThanOrEqual(ENVIRONMENT_LIMIT)
    expect(environments).toContain('preview')
    // Its own list would end somewhere in the middle: whoever compares with it is told nothing.
    expect(projects.map(({ projectId }) => projectId).sort()).toEqual([API, EMPTY])
  })

  const byProject = async () => {
    const { projects } = await getEventEnvironments()
    return projects.sort((a, b) => a.projectId.localeCompare(b.projectId))
  }

  test('says of each project what its own events name, and whether some name nothing', async () => {
    const reported = (environments: string[]) => ({ environments, appEnvironments: environments })
    expect(await byProject()).toEqual([
      { projectId: WEB, ...reported(['production', 'staging']), hasUnnamed: false },
      { projectId: API, ...reported(['preview']), hasUnnamed: true },
      { projectId: EMPTY, ...reported([]), hasUnnamed: false },
    ])
  })

  test('an app is not said to report what only the console’s own test event names', async () => {
    for (const id of [WEB, API, EMPTY]) await ingestEvent(id, testEventOf(new Date()))
    await send(API, { environment: 'test' })
    expect(await byProject()).toMatchObject([
      {
        environments: ['production', 'staging', 'test'],
        appEnvironments: ['production', 'staging'],
      },
      { environments: ['preview', 'test'], appEnvironments: ['preview', 'test'] },
      { environments: ['test'], appEnvironments: [] },
    ])
    // The list of issues still narrows to it: the test event is an issue like any other.
    expect(await named([EMPTY])).toEqual(['test'])
  })
})
