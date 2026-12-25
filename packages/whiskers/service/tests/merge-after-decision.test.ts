import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, loopReadiness, mergePullRequest } from '../src/review'
import * as client from '../src/review/github/client'
import { allDone, endReviews } from './review-run/support'
import { CART_DIFF, SKIPS } from './support/cart'
import { holdLongWaits } from './support/clock'
import { deliver } from './support/deliver'
import { eventually } from './support/eventually'
import { holdCall, refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'

const MERGE = 'PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge'
/** What only a merge asks GitHub. */
const ANSWERS: Record<string, unknown> = {
  'GET /repos/{owner}/{repo}': { allow_squash_merge: true },
  'GET /repos/{owner}/{repo}/rules/branches/{branch}': [],
  'GET /repos/{owner}/{repo}/branches/{branch}': {},
  'GET /repos/{owner}/{repo}/commits': [],
  [MERGE]: { sha: 'fedcba9' },
}
const LONGER_THAN_A_MERGE_MS = 100
const NOT_COUNTED = {
  error: 'what people decided about its findings is not counted yet; call again in a minute',
}

let pull: PullRequest
let merges = 0

async function acceptMerges(): Promise<void> {
  const octokit = await client.octokitFor(REF.owner, REF.repo)
  const request = octokit.request as (route: string, params: object) => Promise<unknown>
  const accepting = async (route: string, params: object) => {
    if (route === MERGE) merges += 1
    return route in ANSWERS ? { data: ANSWERS[route] } : await request(route, params)
  }
  spyOn(client, 'octokitFor').mockResolvedValue({ ...octokit, request: accepting } as never)
}

const merge = () =>
  mergePullRequest({
    pr: `${REF.owner}/${REF.repo}#${REF.prNumber}`,
    method: 'squash',
    isAuto: false,
    head: pull.head,
  })
const resolve = (by: string | null) =>
  Object.assign(pull.threads[0] ?? {}, {
    isResolved: by !== null,
    resolvedBy: by === null ? null : { login: by },
  })

beforeEach(async () => {
  await emptyTestDatabase(db)
  merges = 0
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await acceptMerges()
  await deliver(pull)
  await allDone()
  resolve('ana')
  await applyDecision(REF)
  expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

describe('a mergeable pull request is', () => {
  test('merged when nobody decided anything since', async () => {
    expect(await merge()).toMatchObject({ merged: true })
    expect(merges).toBe(1)
  })

  test('not merged over a blocker somebody opened again, though nobody told the worker', async () => {
    resolve(null)
    expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
    expect(await merge()).toEqual({
      error: 'the verdict on this commit no longer stands; ask whether it is ready again',
    })
    expect(await loopReadiness(REF)).toMatchObject({ isReady: false, isCurrentHead: true })
    expect(merges).toBe(0)
  })

  test('not merged while GitHub is still being told of such a decision', async () => {
    const check = await holdCall((route) => route.startsWith('POST') && route.includes('check'))
    resolve(null)
    const deciding = applyDecision(REF)
    await eventually(() => expect(check.isOnItsWay()).toBe(true))
    expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
    const merging = merge()
    await Bun.sleep(LONGER_THAN_A_MERGE_MS)
    check.release()
    expect((await deciding).state).toBe('updated')
    expect(await merging).toMatchObject({ error: expect.stringContaining('no longer stands') })
    expect(merges).toBe(0)
  })

  test('not merged while GitHub does not say whose decision it was', async () => {
    const { tick } = holdLongWaits()
    // Nobody else's name: who may write is remembered between tests.
    pull.insiders.push('iris')
    resolve('iris')
    const isBack = await refuseCalls((route) => route.endsWith('/permission'), 502)
    expect(await merge()).toEqual(NOT_COUNTED)
    expect(merges).toBe(0)
    isBack()
    expect(await merge()).toMatchObject({ merged: true })
    // What the refused merge left to be tried again may only run after the first of these.
    await tick()
    await applyDecision(REF)
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })
})
