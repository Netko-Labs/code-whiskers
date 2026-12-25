import { afterAll, afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { readDecisions } from '../src/review/decisions'
import { nameOf, SKIPS } from './support/cart'
import { fakeGithub } from './support/github'
import { REF } from './support/pull-request'
import { startFakeStudio } from './support/studio'
import { threadsPage } from './support/threads'

const studio = startFakeStudio()

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  fakeGithub({ reviewThreads: threadsPage([]) })
})
afterEach(() => mock.restore())
afterAll(() => studio.stop())

test('what somebody dismissed in the console a moment ago counts at once', async () => {
  const dismissed = {
    itemKind: 'finding',
    itemRef: nameOf(SKIPS),
    status: 'dismissed',
    note: null,
  }
  expect(await readDecisions(REF)).toEqual({ threads: [], suppressions: [] })
  studio.rules = [dismissed]
  expect(await readDecisions(REF)).toEqual({ threads: [], suppressions: [dismissed] })
})
