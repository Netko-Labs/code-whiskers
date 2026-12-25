import { afterAll, describe, expect, spyOn, test } from 'bun:test'
import { githubAccessFor } from '../src/github-access'
import { fetchPrDiff, octokitFor, postPrComment } from '../src/review/github'
import { ciOf } from '../src/review/readiness'

const REF = { owner: 'acme', repo: 'broken-answer', prNumber: 1 }
const HEAD = { sha: 'a'.repeat(40), mergeableState: 'clean' }

/** By the last part of the path. */
const answers: Record<string, (init: RequestInit) => Response | Promise<Response>> = {
  installation: () => Response.json({ id: 1, events: [] }),
  access_tokens: () =>
    Response.json({ token: 'token', expires_at: '2099-01-01T00:00:00Z', permissions: {} }),
  status: () => Response.json({ state: 'pending', total_count: 0, statuses: [] }),
}
const github = async (url: string, init: RequestInit) =>
  answers[new URL(url).pathname.split('/').at(-1) ?? '']?.(init)
const fetched = spyOn(globalThis, 'fetch').mockImplementation(github as unknown as typeof fetch)
afterAll(() => fetched.mockRestore())

/** The first bytes of an answer whose connection is lost then. */
const brokenOff = (begins = '[{"id": 1, "name": "te', type = 'application/json', status = 200) =>
  new Response(
    new ReadableStream({
      start(stream) {
        stream.enqueue(new TextEncoder().encode(begins))
        stream.error(new Error('connection lost'))
      },
    }),
    { status, headers: { 'content-type': `${type}; charset=utf-8` } },
  )
const outcomeOf = (asked: Promise<unknown>) =>
  asked.catch((error: Error) => `${error.name}: ${error.message}`)
const ci = async () => await ciOf(await octokitFor(REF.owner, REF.repo), REF, HEAD)

describe('an answer of GitHub that breaks off', () => {
  test('is not read as an empty diff, which would be approved', async () => {
    answers['1'] = () => brokenOff('diff --git a/src/till.ts', 'application/vnd.github.diff')
    expect(await outcomeOf(fetchPrDiff(REF))).toBe('HttpError: connection lost')
  })

  test('is not read as "no checks", which would clear a pull request for merging', async () => {
    answers['check-runs'] = () => brokenOff()
    expect(await outcomeOf(ci())).toBe('HttpError: connection lost')
  })

  test('is not read as an App that nobody installed', async () => {
    answers.installations = () => brokenOff()
    expect(await outcomeOf(githubAccessFor(404_101))).toBe('HttpError: connection lost')
  })

  test('leaves a comment posted: sent again, it would be there twice', async () => {
    answers.comments = () => brokenOff('{"id": 1, "ht', 'application/json', 201)
    expect(await outcomeOf(postPrComment(REF, 'Done.'))).toBeUndefined()
  })
})

test('an answer that never comes is given up after a while', async () => {
  const timeout = AbortSignal.timeout.bind(AbortSignal)
  const limit = spyOn(AbortSignal, 'timeout').mockImplementation((ms) => timeout(ms / 6_000))
  answers['check-runs'] = ({ signal }) =>
    new Promise((_, reject) =>
      signal?.addEventListener('abort', () => reject(new Error('silent for too long'))),
    )
  const waited = Bun.sleep(1_000).then(() => 'still waiting')
  const ended = await Promise.race([outcomeOf(ci()), waited])
  limit.mockRestore()
  expect(ended).toBe('HttpError: silent for too long')
})
