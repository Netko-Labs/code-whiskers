import { beforeEach, describe, expect, test } from 'bun:test'
import { releaseCommitTable, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getRelease, getReleaseDeploys, getReleaseIssues } from '../src/queries/releases'
import { MAX_RELEASE_COMMITS } from '../src/releases'
import {
  addDeploy,
  addDeploys,
  addEvent,
  addEvents,
  addIssue,
  addIssues,
  addRelease,
  daysIn,
  startWithTwoProjects,
} from './shared/release-rows'

beforeEach(startWithTwoProjects)

describe('getRelease', () => {
  const detailOf = async (version: string) => {
    const detail = await getRelease({ projectId: 'web', version })
    if (!detail) throw new Error(`no release ${version}`)
    return detail
  }

  test('lists its own deploys however busy the project has been since', async () => {
    const quiet = await addRelease('quiet', daysIn(1))
    await addDeploy(quiet, 'production', daysIn(1))
    const busy = await addRelease('busy', daysIn(2))
    await addDeploys(busy, 'production', daysIn(2), 70)

    const detail = await detailOf('quiet')
    expect(detail.deploys.map((deploy) => [deploy.version, deploy.isActive])).toEqual([
      ['quiet', false],
    ])
    expect(detail.stats.deploys).toBe(1)

    const other = await detailOf('busy')
    expect(other.stats.deploys).toBe(70)
    expect(other.deploys.filter((deploy) => deploy.isActive)).toHaveLength(1)
    expect(other.deploys[0]?.isActive).toBe(true)
  })

  test('the rest of a long deploy history is a page away', async () => {
    const busy = await addRelease('busy', daysIn(2))
    await addDeploys(busy, 'production', daysIn(2), 30)
    const detail = await detailOf('busy')
    const rest = await getReleaseDeploys({
      projectId: 'web',
      version: 'busy',
      cursor: detail.cursors.deploys ?? undefined,
      limit: 25,
    })
    const ids = [...detail.deploys, ...(rest?.deploys ?? [])].map((deploy) => deploy.id)
    expect(new Set(ids).size).toBe(30)
    expect(rest).toMatchObject({ total: 30, nextCursor: null })
  })

  test('each issue list says how many it holds and reaches all of them', async () => {
    await addRelease('v1', daysIn(1))
    const brought = await addIssues(
      Array.from({ length: 30 }, (_, n) => ({
        eventCount: n % 4,
        status: n < 10 ? 'resolved' : 'unresolved',
        level: n < 15 ? 'fatal' : 'warning',
      })),
    )
    await addEvents(brought, 'v1', 'production', daysIn(1))
    const detail = await detailOf('v1')
    expect(detail.newIssues).toHaveLength(25)
    expect(detail.stats).toMatchObject({
      newIssues: 30,
      openNewIssues: 20,
      openNewErrors: 5,
      regressedIssues: 0,
    })
    const rest = await getReleaseIssues({
      projectId: 'web',
      version: 'v1',
      list: 'new',
      cursor: detail.cursors.new ?? undefined,
      limit: 25,
    })
    const ids = [...detail.newIssues, ...(rest?.issues ?? [])].map((issue) => issue.id)
    expect(new Set(ids).size).toBe(30)
    expect(rest).toMatchObject({ total: 30, nextCursor: null })
  })

  test('what is still open leads, then the busiest, whatever page it is on', async () => {
    await addRelease('v1', daysIn(1))
    const statuses = ['resolved', 'unresolved', 'archived'] as const
    const brought = await addIssues(
      Array.from({ length: 12 }, (_, n) => ({ eventCount: 100 - n, status: statuses[n % 3] })),
    )
    await addEvents(brought, 'v1', 'production', daysIn(1))
    const seen: string[] = []
    let cursor: string | undefined
    do {
      const page = await getReleaseIssues({
        projectId: 'web',
        version: 'v1',
        list: 'new',
        cursor,
        limit: 5,
      })
      seen.push(...(page?.issues ?? []).map((issue) => issue.id))
      cursor = page?.nextCursor ?? undefined
    } while (cursor)
    const isOpen = (id: string) => brought.indexOf(id) % 3 === 1
    expect(seen).toEqual([...brought.filter(isOpen), ...brought.filter((id) => !isOpen(id))])
  })

  test('an unknown release and a foreign cursor are told apart', async () => {
    await addRelease('v1', daysIn(1))
    const ask = { projectId: 'web', version: 'v1', limit: 25 } as const
    const cursorWith = (value: unknown) =>
      Buffer.from(JSON.stringify([value, crypto.randomUUID()])).toString('base64url')
    expect(await getReleaseIssues({ ...ask, list: 'new', version: 'nope' })).toBeUndefined()
    for (const cursor of ['nonsense', cursorWith('3'), cursorWith(1.5), cursorWith(1e300)]) {
      expect(await getReleaseIssues({ ...ask, list: 'new', cursor })).toBeNull()
    }
    for (const cursor of ['nonsense', cursorWith(3), cursorWith('1'), cursorWith('soon')]) {
      expect(await getReleaseDeploys({ ...ask, cursor })).toBeNull()
    }
  })

  test('says when the range holds more commits than are kept, and where all of them are', async () => {
    await db.insert(releaseTable).values({
      projectId: 'web',
      version: 'before',
      commitSha: 'aaaaaaa',
      firstSeen: daysIn(1),
      commitsSyncedAt: new Date(),
    })
    const [after] = await db
      .insert(releaseTable)
      .values({
        projectId: 'web',
        version: 'after',
        commitSha: 'bbbbbbb',
        firstSeen: daysIn(2),
        commitsSyncedAt: new Date(),
      })
      .returning({ id: releaseTable.id })
    const commits = (from: number, to: number) =>
      Array.from({ length: to - from }, (_, index) => ({
        releaseId: after?.id as string,
        sha: `sha-${from + index}`,
        message: 'work',
        authorName: 'Ana',
        committedAt: daysIn(2),
        files: [],
      }))
    await db.insert(releaseCommitTable).values(commits(0, 3))
    expect(await detailOf('after')).toMatchObject({
      isCommitsTruncated: false,
      compareUrl: 'https://github.com/acme/web/compare/aaaaaaa...bbbbbbb',
    })
    await db.insert(releaseCommitTable).values(commits(3, MAX_RELEASE_COMMITS))
    expect((await detailOf('after')).isCommitsTruncated).toBe(true)
    expect((await detailOf('before')).compareUrl).toBe(
      'https://github.com/acme/web/commits/aaaaaaa',
    )
  })

  test('where it runs covers environments it was only deployed to', async () => {
    const issue = await addIssue()
    const id = await addRelease('v1', daysIn(1))
    await addEvent(issue, 'v1', 'staging', daysIn(1))
    await addDeploy(id, 'production', daysIn(2))
    expect((await detailOf('v1')).environments).toEqual([
      { name: 'production', isCurrent: true, deployedAt: daysIn(2), count: 0 },
      { name: 'staging', isCurrent: true, deployedAt: null, count: 1 },
    ])
  })
})
