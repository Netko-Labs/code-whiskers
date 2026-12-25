import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import * as service from '@code-whiskers/whiskers-service'
import { askLoop, TOKEN } from './support/loop'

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

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = TOKEN
  spyOn(service, 'hasGithubApp').mockReturnValue(true)
})
afterEach(() => mock.restore())

describe('POST /internal/loop/merge', () => {
  const merge = () => askLoop('POST', 'merge', { pr: PR, head: HEAD })

  test.each<[string, service.MergeOutcome]>([
    [
      'merges the commit studio checked, and says how',
      {
        merged: true,
        method: 'squash',
        sha: 'fedcba9',
      },
    ],
    [
      'names every layer of a stack that went in',
      {
        merged: true,
        sha: 'fedcba9',
        pullRequests: ['acme/shop.js#40', PR],
      },
    ],
    [
      'one that GitHub has not done yet is no refusal',
      {
        merged: false,
        isInQueue: true,
        note: 'it is in the merge queue',
      },
    ],
  ])('%s', async (_, outcome) => {
    const merging = spyOn(service, 'mergePullRequest').mockResolvedValue(outcome)
    const response = await merge()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(outcome)
    expect(merging.mock.calls).toEqual([[{ pr: REF, head: HEAD, isAuto: false }]])
  })

  test('a refusal is a 409 with the reason', async () => {
    spyOn(service, 'mergePullRequest').mockResolvedValue({ error: 'a newer push landed' })
    const refused = await merge()
    expect(refused.status).toBe(409)
    expect(await refused.json()).toEqual({ error: 'a newer push landed' })
  })

  test.each([
    [502, 502, 'GitHub did not answer'],
    [404, 409, 'GitHub refused a request for it'],
  ])('a %i of GitHub on the way is a %i in our words', async (status, ours, error) => {
    const page = Object.assign(new Error('<!DOCTYPE html>'), { name: 'HttpError', status })
    spyOn(service, 'mergePullRequest').mockRejectedValue(page)
    const failed = await merge()
    expect(failed.status).toBe(ours)
    expect(await failed.json()).toEqual({ error })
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
  const response = await askLoop('POST', 'reply', REPLY)
  expect(await response.json()).toEqual(posted)
  expect(posting.mock.calls).toEqual([[{ ...REPLY, pr: REF }]])
})

describe('without the number of a pull request', () => {
  test.each([
    ['a merge', 'mergePullRequest', 'merge', { pr: 'acme/shop.js' }],
    ['a reply', 'postAgentReply', 'reply', { ...REPLY, pr: 'acme/shop.js' }],
  ] as const)('%s is refused and nothing is done', async (_, work, path, body) => {
    const done = spyOn(service, work)
    expect((await askLoop('POST', path, body)).status).toBe(422)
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
    expect((await askLoop(method, path, body, 'internal-test-tokeX')).status).toBe(401)
    expect(done).not.toHaveBeenCalled()
  })
})
