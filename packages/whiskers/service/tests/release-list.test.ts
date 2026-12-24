import { beforeEach, describe, expect, test } from 'bun:test'
import { type Project, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { recordDeploy } from '../src/mutations/releases'
import { getReleases } from '../src/queries/releases'
import type { ReleaseFilter, ReleasePage } from '../src/queries/releases/types'
import {
  addDeploy,
  addEvent,
  addEvents,
  addIssue,
  addRelease,
  daysIn,
  startWithTwoProjects,
} from './shared/release-rows'

const list = async (query: Partial<ReleaseFilter['query']> = {}, projectIds = ['web']) =>
  (await getReleases({ projectIds, query: { limit: 25, ...query } })) as ReleasePage

const versionsOf = (page: ReleasePage) => page.releases.map((row) => row.release)

const environmentsOf = (page: ReleasePage, version: string) =>
  Object.fromEntries(
    page.releases
      .find((row) => row.release === version)
      ?.environments.map((environment) => [environment.name, environment.isCurrent]) ?? [],
  )

beforeEach(startWithTwoProjects)

describe('getReleases', () => {
  test('pages reach every release once, newest first, and each says how many there are', async () => {
    for (let day = 0; day < 5; day += 1) await addRelease(`v${day}`, daysIn(day))
    await addRelease('elsewhere', daysIn(9), 'api')

    const first = await list({ limit: 2 })
    const second = await list({ limit: 2, cursor: first.nextCursor ?? undefined })
    const third = await list({ limit: 2, cursor: second.nextCursor ?? undefined })
    expect([first, second, third].flatMap(versionsOf)).toEqual(['v4', 'v3', 'v2', 'v1', 'v0'])
    expect([first.total, second.total, third.total]).toEqual([5, 5, 5])
    expect(third.nextCursor).toBeNull()
  })

  test('releases first seen in the same instant are neither skipped nor repeated', async () => {
    for (const version of ['a', 'b', 'c']) await addRelease(version, daysIn(1))
    const first = await list({ limit: 2 })
    const second = await list({ limit: 2, cursor: first.nextCursor ?? undefined })
    expect([...versionsOf(first), ...versionsOf(second)].sort()).toEqual(['a', 'b', 'c'])
  })

  test('a cursor from another list is refused, not read as the first page', async () => {
    expect(
      await getReleases({ projectIds: ['web'], query: { limit: 2, cursor: 'nonsense' } }),
    ).toBeNull()
  })

  test('search finds a version or its commit, and reads % and _ as characters', async () => {
    await addRelease('web@1.0', daysIn(1))
    await addRelease('100%_done', daysIn(2))
    await db
      .insert(releaseTable)
      .values({ projectId: 'web', version: '2.0', commitSha: 'abc1234', firstSeen: daysIn(3) })
    expect(versionsOf(await list({ q: 'WEB@' }))).toEqual(['web@1.0'])
    expect(versionsOf(await list({ q: 'abc1' }))).toEqual(['2.0'])
    expect(versionsOf(await list({ q: '%_' }))).toEqual(['100%_done'])
    expect((await list({ q: 'web' })).total).toBe(1)
  })

  test('an environment filter keeps releases that reached it by an event or a deploy', async () => {
    const issue = await addIssue()
    await addRelease('seen', daysIn(1))
    await addEvent(issue, 'seen', 'staging', daysIn(1))
    await addDeploy(await addRelease('deployed', daysIn(2)), 'staging', daysIn(2))
    await addDeploy(await addRelease('other', daysIn(3)), 'production', daysIn(3))
    const page = await list({ environment: 'staging' })
    expect(versionsOf(page)).toEqual(['deployed', 'seen'])
    expect(page.total).toBe(2)
    expect(page.environments).toEqual(['production', 'staging'])
    expect(versionsOf(await list({ environment: 'staging,production' }))).toEqual([
      'other',
      'deployed',
      'seen',
    ])
  })

  test('the open filter keeps releases with something they brought, or brought back, unresolved', async () => {
    for (const [day, version] of ['brought', 'mended', 'returned', 'quiet'].entries()) {
      await addRelease(version, daysIn(day))
    }
    await addEvent(await addIssue(), 'brought', 'production', daysIn(0))
    await addEvent(await addIssue({ status: 'resolved' }), 'mended', 'production', daysIn(1))
    const reopened = await addIssue({ regressedAt: daysIn(2) })
    await addEvent(reopened, 'brought', 'production', daysIn(0))
    await addEvent(reopened, 'returned', 'production', daysIn(2))

    const page = await list({ open: 'true' })
    expect(versionsOf(page)).toEqual(['returned', 'brought'])
    expect(page.total).toBe(2)
    expect((await list({ open: 'false' })).total).toBe(4)
  })

  test('an older page never calls its first release live when a newer one runs there', async () => {
    const issue = await addIssue()
    for (const [day, version] of ['old', 'mid', 'new'].entries()) {
      await addRelease(version, daysIn(day))
      await addEvent(issue, version, 'production', daysIn(day))
    }
    await addEvent(issue, 'old', 'staging', daysIn(0))

    const first = await list({ limit: 1 })
    const second = await list({ limit: 2, cursor: first.nextCursor ?? undefined })
    expect(environmentsOf(first, 'new')).toEqual({ production: true })
    expect(environmentsOf(second, 'mid')).toEqual({ production: false })
    expect(environmentsOf(second, 'old')).toEqual({ production: false, staging: true })
  })

  test('every environment a release reported from is read, not only its first', async () => {
    const issue = await addIssue()
    await addRelease('old', daysIn(1))
    await addRelease('new', daysIn(2))
    for (const environment of ['staging', 'preview', 'production', 'production', null]) {
      await addEvent(issue, 'old', environment, daysIn(1))
    }
    await addEvent(issue, 'new', 'preview', daysIn(2))

    const page = await list()
    expect(page.environments).toEqual(['preview', 'production', 'staging'])
    expect(environmentsOf(page, 'old')).toEqual({ preview: false, production: true, staging: true })
    expect(environmentsOf(page, 'new')).toEqual({ preview: true })
    const everywhere = await getReleases({ query: { limit: 25 } })
    expect(everywhere?.environments).toEqual(page.environments)
  })

  test('a deploy says what runs, whatever the events say', async () => {
    const issue = await addIssue()
    const rolledBackTo = await addRelease('v1', daysIn(1))
    const newer = await addRelease('v2', daysIn(2))
    await addEvent(issue, 'v2', 'production', daysIn(2))
    await addDeploy(newer, 'production', daysIn(2))
    await addDeploy(rolledBackTo, 'production', daysIn(3))
    const page = await list()
    expect(environmentsOf(page, 'v1')).toEqual({ production: true })
    expect(environmentsOf(page, 'v2')).toEqual({ production: false })
    expect(page.releases[1]?.lastDeploy?.deployedAt).toEqual(daysIn(3))
  })

  test('a deploy dated ahead of now is replaced by the next one, not kept live until then', async () => {
    const api = { id: 'api', repository: null } as Project
    const deploy = { version: 'v1', environment: 'production' }
    await recordDeploy(api, { ...deploy, deployedAt: new Date(Date.now() + 9 * 3_600_000) })
    await Bun.sleep(5)
    await recordDeploy(api, { ...deploy, version: 'v2' })
    const page = await list({}, ['api'])
    expect(versionsOf(page)).toEqual(['v2', 'v1'])
    expect(environmentsOf(page, 'v1')).toEqual({ production: false })
    expect(environmentsOf(page, 'v2')).toEqual({ production: true })
  })

  test('counts what it brought and what came back in it, and how much of each is still open', async () => {
    await addRelease('v1', daysIn(1))
    await addRelease('v2', daysIn(2))
    const fixed = await addIssue({ status: 'resolved' })
    const open = await addIssue({ level: 'warning' })
    const archived = await addIssue({ status: 'archived' })
    await addEvents([fixed, open, archived], 'v2', 'production', daysIn(2))
    const reopened = await addIssue({ regressedAt: daysIn(3) })
    await addEvent(reopened, 'v1', 'production', daysIn(1))
    await addEvent(reopened, 'v2', 'production', daysIn(3))

    const [v2, v1] = (await list()).releases
    expect(v2).toMatchObject({
      newIssues: 3,
      newErrors: 2,
      openNewIssues: 1,
      openNewErrors: 0,
      regressedIssues: 1,
      openRegressedIssues: 1,
      events: 4,
    })
    expect(v1).toMatchObject({
      newIssues: 1,
      openNewIssues: 1,
      openNewErrors: 1,
      regressedIssues: 0,
    })
  })

  test('no project in scope is an empty page', async () => {
    await addRelease('v1', daysIn(1))
    expect(await list({}, [])).toEqual({
      releases: [],
      nextCursor: null,
      total: 0,
      environments: [],
    })
  })
})
