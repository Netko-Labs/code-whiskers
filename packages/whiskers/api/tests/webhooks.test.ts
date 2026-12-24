import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

const SECRET = 'webhook-secret-for-tests'
whiskersEnvConfig.github.webhookSecret = SECRET
const { botHandle } = whiskersEnvConfig.github

const received: { action: string; wanted: string }[] = []
const rerun: unknown[] = []
const mentions: unknown[] = []
let isDatabaseDown = false
let isMentionBroken = false

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  receivePullRequest: async ({ action }: { action: string }, wanted: string) => {
    if (isDatabaseDown) throw new Error('connection refused')
    received.push({ action, wanted })
    return wanted === 'none' ? undefined : { owner: 'acme', repo: 'shop', prNumber: 7 }
  },
  rerunCheck: async (event: unknown) => {
    rerun.push(event)
    return { state: 'started', message: 'Reviewing abc1234.' }
  },
  runMention: async (ref: unknown) => {
    mentions.push(ref)
    if (isMentionBroken) throw new Error('connection refused')
  },
}))

const { webhookRoutes } = await import('../src/routes/webhooks')

const deliver = (event: string, payload: unknown, headers: Record<string, string> = {}) => {
  const body = JSON.stringify(payload)
  const signature = createHmac('sha256', SECRET).update(body).digest('hex')
  return webhookRoutes.handle(
    new Request('http://whiskers.test/webhooks/github', {
      method: 'POST',
      headers: {
        'x-github-event': event,
        'x-hub-signature-256': `sha256=${signature}`,
        ...headers,
      },
      body,
    }),
  )
}

const repository = { id: 900, name: 'shop', full_name: 'acme/shop', owner: { login: 'acme' } }
const pullRequest = (action: string, patch: Record<string, unknown> = {}) => ({
  action,
  number: 7,
  repository,
  sender: { login: 'ana' },
  ...patch,
})

beforeEach(() => {
  for (const calls of [received, rerun, mentions]) calls.length = 0
  isDatabaseDown = false
  isMentionBroken = false
})

describe('a pull_request webhook', () => {
  test.each([
    ['opened', 'push', {}],
    ['synchronize', 'push', {}],
    ['reopened', 'push', {}],
    ['ready_for_review', 'push', {}],
    ['closed', 'none', {}],
    ['converted_to_draft', 'none', {}],
    ['labeled', 'none', {}],
    ['edited', 'none', { changes: { title: { from: 'Old' } } }],
    ['edited', 'whole_diff', { changes: { base: { ref: { from: 'main' } } } }],
    ['synchronize', 'none', { sender: { login: `${botHandle}[bot]` } }],
  ])('%s is always kept, and asks for a review of: %s', async (action, wanted, patch) => {
    const response = await deliver('pull_request', pullRequest(action, patch))
    expect(response.status).toBe(200)
    expect(received).toEqual([{ action, wanted }])
  })

  test('answers with the pull request whose push is in the queue', async () => {
    const response = await deliver('pull_request', pullRequest('opened'))
    expect(await response.json()).toEqual({
      ok: true,
      queued: { owner: 'acme', repo: 'shop', prNumber: 7 },
    })
  })

  test('that could not be kept is a failed delivery, which GitHub can be asked to repeat', async () => {
    isDatabaseDown = true
    expect((await deliver('pull_request', pullRequest('opened'))).status).toBe(500)
  })

  test('without the right signature is nobody’s', async () => {
    const forged = { 'x-hub-signature-256': `sha256=${'0'.repeat(64)}` }
    expect((await deliver('pull_request', pullRequest('opened'), forged)).status).toBe(401)
    expect(received).toEqual([])
  })
})

describe('a check webhook', () => {
  test('runs the review again when somebody presses Re-run, on one check or on all', async () => {
    const run = { check_run: { name: 'code-whiskers review', head_sha: 'abc' }, repository }
    const suite = { check_suite: { head_sha: 'abc' }, repository }
    const response = await deliver('check_run', { action: 'rerequested', ...run })
    expect(await response.json()).toEqual({ ok: true, review: 'started' })
    await deliver('check_suite', { action: 'rerequested', ...suite })
    expect(rerun).toMatchObject([
      { check_run: { head_sha: 'abc' } },
      { check_suite: { head_sha: 'abc' } },
    ])
  })

  test('of any other kind is ignored: GitHub sends them for every push', async () => {
    const run = { check_run: { name: 'code-whiskers review', head_sha: 'abc' }, repository }
    for (const action of ['created', 'completed']) {
      expect((await deliver('check_run', { action, ...run })).status).toBe(200)
    }
    await deliver('check_suite', { action: 'requested', check_suite: { head_sha: 'abc' } })
    expect(rerun).toEqual([])
  })
})

describe('a mention', () => {
  const comment = {
    action: 'created',
    issue: { number: 7, pull_request: {} },
    comment: {
      id: 1,
      body: `@${botHandle} review`,
      author_association: 'MEMBER',
      user: { login: 'ana', type: 'User' },
    },
    repository,
  }

  test('is answered once, also when its delivery is repeated', async () => {
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-1' })
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-1' })
    expect(mentions).toEqual([{ owner: 'acme', repo: 'shop', prNumber: 7 }])
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-2' })
    expect(mentions).toHaveLength(2)
  })

  test('is answered once when both deliveries arrive before its author is looked up', async () => {
    const same = { 'x-github-delivery': 'delivery-3' }
    await Promise.all([
      deliver('issue_comment', comment, same),
      deliver('issue_comment', comment, same),
    ])
    expect(mentions).toHaveLength(1)
  })

  test('that broke is taken again when its delivery is repeated', async () => {
    isMentionBroken = true
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-4' })
    isMentionBroken = false
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-4' })
    expect(mentions).toHaveLength(2)
  })
})
