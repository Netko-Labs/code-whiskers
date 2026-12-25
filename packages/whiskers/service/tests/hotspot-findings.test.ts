import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getHotspotFindings, getHotspots } from '../src/queries'
import * as realtime from '../src/realtime'
import { eventually } from './support/eventually'
import { fakeGithub, httpError } from './support/github'
import { dismissInConsole, finding, pull, review } from './support/pull-list'

const CODEOWNERS = 'GET /repos/{owner}/{repo}/contents/{path}'
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000)
const fileOf = (text: string) => ({ content: btoa(text), encoding: 'base64' })

beforeEach(async () => {
  await emptyTestDatabase(db)
  fakeGithub({
    [CODEOWNERS]: () => {
      throw httpError(404)
    },
  })
})
afterEach(() => mock.restore())

const PLACE = { repository: 'acme/shop', directory: 'src/cart' }

describe('a hotspot', () => {
  test('counts a finding once per pull request, also when a later push fixed it', async () => {
    const first = await review(1, { createdAt: daysAgo(3) })
    await finding(first, { file: 'src/cart/total.ts', severity: 'critical', fingerprint: 'f1' })
    await finding(first, { file: 'src/cart/tax.ts', severity: 'high', fingerprint: 'f2' })
    const second = await review(1, { createdAt: daysAgo(2) })
    await finding(second, {
      file: 'src/cart/tax.ts',
      severity: 'medium',
      fingerprint: 'f2',
      title: 'Tax is rounded twice',
    })
    await finding(await review(2, { createdAt: daysAgo(1) }), {
      file: 'src/cart/total.ts',
      severity: 'low',
      fingerprint: 'f1',
    })
    await finding(await review(3, { createdAt: daysAgo(100) }), { file: 'src/cart/old.ts' })
    await finding(await review(4, { status: 'failed' }), { file: 'src/cart/half.ts' })

    const [spot, ...others] = await getHotspots()
    expect(others).toEqual([])
    expect(spot).toMatchObject({
      ...PLACE,
      findings: 3,
      critical: 1,
      high: 0,
      medium: 1,
      low: 1,
      pullRequests: 2,
    })
  })

  test('counts findings from before they had ids only in the newest review', async () => {
    await finding(await review(1, { createdAt: daysAgo(2) }), { file: 'src/cart/a.ts' })
    await finding(await review(1, { createdAt: daysAgo(1) }), { file: 'src/cart/a.ts' })
    expect(await getHotspots()).toMatchObject([{ findings: 1, pullRequests: 1 }])
  })

  test('opens to exactly what it counted, by pull request, the last one first', async () => {
    await db.insert(pullRequestTable).values(pull(2, { title: 'Count money in cents' }))
    const first = await review(1, { createdAt: daysAgo(3) })
    await finding(first, { file: 'src/cart/total.ts', title: 'Any cart can be read', line: 9 })
    await finding(first, { file: 'src/cart/lib/a/b.ts', title: 'Deeper down' })
    await finding(first, { file: 'src/cartography/map.ts', title: 'Another directory' })
    const before = await review(2, { createdAt: daysAgo(2) })
    await finding(before, { file: 'src/cart/tax.ts', title: 'Rounded twice', fingerprint: 'f1' })
    const newest = await review(2, { createdAt: daysAgo(1) })
    await finding(newest, { file: 'src/cart/tax.ts', title: 'Floats', fingerprint: 'f2' })

    const spot = (await getHotspots()).find(({ directory }) => directory === PLACE.directory)
    const opened = await getHotspotFindings({ ...PLACE, repository: 'Acme/Shop' })
    expect(spot?.findings).toBe(3)
    expect(opened.total).toBe(3)
    expect(opened.pullRequests).toMatchObject([
      {
        number: 2,
        title: 'Count money in cents',
        state: 'open',
        reviewId: newest,
        findings: [
          { title: 'Floats', isOpen: true },
          { title: 'Rounded twice', isOpen: false },
        ],
      },
      {
        number: 1,
        title: null,
        state: null,
        findings: [{ file: 'src/cart/total.ts', line: 9, isOpen: true }],
      },
    ])
  })

  test('has nothing open that was dismissed in the console or closed unmerged', async () => {
    await db
      .insert(pullRequestTable)
      .values([pull(1), pull(2, { state: 'closed' }), pull(3, { state: 'merged' })])
    const before = { file: 'src/cart/total.ts', title: 'Any cart can be read', fingerprint: 'f1' }
    await finding(await review(1, { createdAt: daysAgo(3) }), before)
    const now = await review(1, { createdAt: daysAgo(2) })
    await finding(now, { ...before, title: 'Carts have no owner' })
    await finding(now, { file: 'src/cart/tax.ts', title: 'Rounded twice', fingerprint: 'f2' })
    await finding(await review(2, { createdAt: daysAgo(4) }), { file: 'src/cart/a.ts' })
    await finding(await review(3, { createdAt: daysAgo(5) }), { file: 'src/cart/b.ts' })
    dismissInConsole('acme/shop', 'src/cart/total.ts:Any cart can be read')

    const { total, pullRequests } = await getHotspotFindings({ ...PLACE, repository: 'Acme/Shop' })
    expect(total).toBe(4)
    expect(
      pullRequests.map(({ number, findings }) => [
        number,
        ...findings.map(({ title, isOpen }) => `${title}: ${isOpen}`),
      ]),
    ).toEqual([
      [1, 'Rounded twice: true', 'Carts have no owner: false'],
      [2, 'Money as floats: false'],
      [3, 'Money as floats: true'],
    ])
  })

  test('of the root holds the files that are in no directory', async () => {
    const only = await review(1)
    await finding(only, { file: 'README.md', title: 'Says npm' })
    await finding(only, { file: 'src/a.ts' })
    const opened = await getHotspotFindings({ repository: 'acme/shop', directory: '.' })
    expect(opened.pullRequests[0]?.findings.map(({ file }) => file)).toEqual(['README.md'])
  })
})

describe('who owns a hotspot', () => {
  const inRepository = async (repo: string) =>
    await finding(await review(1, { repo }), { file: 'src/cart/total.ts' })

  test('is not known yet while GitHub is silent, and the map does not wait for it', async () => {
    await inRepository('silent')
    const { promise, resolve } = Promise.withResolvers<unknown>()
    fakeGithub({ [CODEOWNERS]: () => promise })
    const told = spyOn(realtime, 'announce').mockImplementation(() => {})

    expect(await getHotspots()).toMatchObject([{ owners: [], isOwnerKnown: false }])
    expect(told).not.toHaveBeenCalled()

    resolve(fileOf('src/cart/ @acme/checkout'))
    await eventually(async () => {
      expect(await getHotspots()).toMatchObject([
        { owners: ['@acme/checkout'], isOwnerKnown: true },
      ])
    })
    expect(told).toHaveBeenCalledWith('reviews')
  })

  test('is nobody once GitHub knows no such file', async () => {
    await inRepository('unowned')
    await getHotspots()
    await eventually(async () => {
      expect(await getHotspots()).toMatchObject([{ owners: [], isOwnerKnown: true }])
    })
  })

  test('stays unknown when GitHub refuses, which is not asked again at once', async () => {
    await inRepository('refused')
    const github = fakeGithub({
      [CODEOWNERS]: () => {
        throw httpError(403)
      },
    })
    for (let visit = 0; visit < 3; visit += 1) {
      expect(await getHotspots()).toMatchObject([{ owners: [], isOwnerKnown: false }])
      await Bun.sleep(5)
    }
    expect(github.to(CODEOWNERS)).toHaveLength(1)
  })
})
