import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import * as service from '@code-whiskers/whiskers-service'
import { loopRoutes } from '../src/routes/internal/loop'

const TOKEN = 'internal-test-token'
const PR = 'acme/shop.js#41'
const REF = { owner: 'acme', repo: 'shop.js', prNumber: 41 }
const HEAD = 'abcdef1234567890abcdef1234567890abcdef12'
const REPLY = {
  pr: PR,
  id: 'wf_7c1e',
  kind: 'fixed',
  message: 'In abcdef1.',
  agent: 'laptop',
} as const

const send = (method: string, path: string, body?: unknown, token = TOKEN) =>
  loopRoutes.handle(
    new Request(`http://whiskers.test/internal/loop/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = TOKEN
  spyOn(service, 'hasGithubApp').mockReturnValue(true)
})
afterEach(() => mock.restore())

describe('POST /internal/loop/merge', () => {
  const merge = () => send('POST', 'merge', { pr: PR, head: HEAD })

  test('merges the commit studio checked, and says how', async () => {
    const outcome = { merged: true, method: 'squash', sha: 'fedcba9' } as const
    const merging = spyOn(service, 'mergePullRequest').mockResolvedValue(outcome)
    const response = await merge()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(outcome)
    expect(merging.mock.calls).toEqual([[{ pr: REF, head: HEAD, isAuto: false }]])
  })

  test('a refusal and a failure are a 409 with the reason', async () => {
    const merging = spyOn(service, 'mergePullRequest')
    merging.mockResolvedValue({ error: 'a newer push landed' })
    const refused = await merge()
    expect(refused.status).toBe(409)
    expect(await refused.json()).toEqual({ error: 'a newer push landed' })

    merging.mockRejectedValue(new Error('Bad Gateway'))
    const failed = await merge()
    expect(failed.status).toBe(409)
    expect(await failed.json()).toEqual({ error: 'Bad Gateway' })
  })

  test('is a 501 without the App: a token of a person merges nothing', async () => {
    spyOn(service, 'hasGithubApp').mockReturnValue(false)
    const merging = spyOn(service, 'mergePullRequest')
    expect((await merge()).status).toBe(501)
    expect(merging).not.toHaveBeenCalled()
  })
})

test('a reply goes to the pull request it names', async () => {
  const posted = { url: 'https://github.com/acme/shop.js/pull/41#discussion_r12' }
  const posting = spyOn(service, 'postAgentReply').mockResolvedValue(posted)
  const response = await send('POST', 'reply', REPLY)
  expect(await response.json()).toEqual(posted)
  expect(posting.mock.calls).toEqual([[{ ...REPLY, pr: REF }]])
})

describe('without the number of a pull request', () => {
  test.each([
    ['a merge', 'mergePullRequest', 'merge', { pr: 'acme/shop.js' }],
    ['a reply', 'postAgentReply', 'reply', { ...REPLY, pr: 'acme/shop.js' }],
  ] as const)('%s is refused and nothing is done', async (_, work, path, body) => {
    const done = spyOn(service, work)
    expect((await send('POST', path, body)).status).toBe(422)
    expect(done).not.toHaveBeenCalled()
  })
})

describe('without the token', () => {
  const at = `pr=${encodeURIComponent(PR)}`

  test.each([
    ['the status', 'loopStatus', 'GET', `status?${at}`, undefined],
    ['the readiness', 'loopReadiness', 'GET', `readiness?${at}`, undefined],
    ['a review', 'requestAnotherReview', 'POST', 'review', { pr: PR }],
    ['a reply', 'postAgentReply', 'POST', 'reply', REPLY],
    ['a merge', 'mergePullRequest', 'POST', 'merge', { pr: PR }],
  ] as const)('%s is refused and nothing is done', async (_, work, method, path, body) => {
    const done = spyOn(service, work)
    expect((await send(method, path, body, 'internal-test-tokeX')).status).toBe(401)
    expect(done).not.toHaveBeenCalled()
  })
})
