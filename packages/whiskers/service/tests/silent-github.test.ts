import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { loopReadiness } from '../src/review'
import { pushOnGithub } from '../src/review/status/push'

const PR = { owner: 'acme-labs', repo: 'silent', prNumber: 7 }

const github = spyOn(globalThis, 'fetch')
beforeEach(async () => {
  // Octokit looks the same from outside while it sleeps out a rate limit.
  github.mockImplementation((() => new Promise(() => {})) as unknown as typeof fetch)
  await emptyTestDatabase(db)
})
afterAll(() => github.mockRestore())

describe('a GitHub that neither answers nor refuses', () => {
  test('leaves the newest push unknown', async () => {
    expect(await pushOnGithub(PR, undefined, 20)).toBeNull()
  })

  test('is named as the reason a merge cannot be judged', async () => {
    await db.insert(reviewTable).values({
      ...PR,
      headSha: 'a'.repeat(40),
      status: 'completed',
      loopVerdict: 'mergeable',
      round: 1,
    })
    expect(await loopReadiness(PR, 20)).toEqual({
      error: 'GitHub did not say whether it can be merged (no answer from GitHub in 0.02s)',
    })
  })
})
