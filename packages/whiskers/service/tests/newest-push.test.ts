import { afterAll, beforeEach, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { loopStatus } from '../src/review'
import { respond, signInAnswer } from './support/signed-in-github'

const PR = { owner: 'acme-labs', repo: 'pushed', prNumber: 9 }
const OLD = 'a'.repeat(40)
const NEW = 'b'.repeat(40)

let head = OLD
let answers = 0

const github = spyOn(globalThis, 'fetch')
beforeEach(async () => {
  github.mockImplementation((async (input: Request | URL | string) => {
    const url = new URL(input instanceof Request ? input.url : input)
    const signIn = signInAnswer(url)
    if (signIn) return signIn
    answers += 1
    const repo = { full_name: 'acme-labs/pushed' }
    return respond(url, { state: 'open', head: { sha: head, repo }, base: { sha: OLD, repo } })
  }) as typeof fetch)
  await emptyTestDatabase(db)
})
afterAll(() => github.mockRestore())

test('GitHub is asked again once a newer review than its last answer has begun', async () => {
  await db.insert(reviewTable).values({
    ...PR,
    headSha: OLD,
    status: 'completed',
    loopVerdict: 'mergeable',
    round: 1,
    createdAt: new Date(0),
  })
  expect(await loopStatus(PR)).toMatchObject({ state: 'completed', head: OLD })
  await loopStatus(PR)
  expect(answers).toBe(1)

  head = NEW
  const createdAt = new Date(Date.now() + 1)
  await db.insert(reviewTable).values({ ...PR, headSha: NEW, status: 'running', createdAt })
  expect(await loopStatus(PR)).toMatchObject({ state: 'running', head: NEW, reviewedHead: OLD })
})
