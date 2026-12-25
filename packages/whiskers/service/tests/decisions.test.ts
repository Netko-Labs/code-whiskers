import { afterAll, afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import * as realtime from '../src/realtime/announce'
import { applyConsoleDecision, applyDecision } from '../src/review'
import { readDecisions } from '../src/review/decisions'
import { dropStudioCache } from '../src/shared/studio'
import { nameOf, SKIPS } from './support/cart'
import { fakeGithub } from './support/github'
import { finding, list, pull, review } from './support/pull-list'
import { REF } from './support/pull-request'
import { startFakeStudio } from './support/studio'
import { threadsPage } from './support/threads'

const studio = startFakeStudio()
const dismissed = { itemKind: 'finding', itemRef: nameOf(SKIPS), status: 'dismissed', note: null }

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  dropStudioCache('suppressions')
  fakeGithub({
    reviewThreads: threadsPage([]),
    'GET /repos/{owner}/{repo}/pulls/{pull_number}': { state: 'closed', head: {}, base: {} },
  })
})
afterEach(() => mock.restore())
afterAll(() => studio.stop())

test('what somebody dismissed in the console a moment ago counts at once', async () => {
  expect(await readDecisions(REF)).toEqual({ threads: [], suppressions: [] })
  studio.rules = [dismissed]
  expect(await readDecisions(REF)).toEqual({ threads: [], suppressions: [dismissed] })
})

test('the lists count without it at once, on a pull request that was merged too', async () => {
  const { file, title } = SKIPS
  await db.insert(pullRequestTable).values(pull(REF.prNumber, { state: 'merged' }))
  await finding(await review(REF.prNumber, { loopVerdict: 'needs_changes' }), { file, title })
  const leftOpen = async () => (await list({ state: 'merged' })).pullRequests[0]?.open?.high
  expect(await leftOpen()).toBe(1)

  const announce = spyOn(realtime, 'announce').mockImplementation(() => {})
  studio.rules = [dismissed]
  await applyConsoleDecision({ repo: 'acme/shop', file, title })
  expect(announce).toHaveBeenCalledWith('reviews')
  expect(await leftOpen()).toBe(0)
  expect(await applyDecision(REF)).toEqual({ state: 'closed' })
})
