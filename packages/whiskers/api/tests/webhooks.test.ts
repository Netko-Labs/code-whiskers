import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { CheckRerunEvent } from '@code-whiskers/whiskers-domain'
import type { CheckRerun, Mention } from '@code-whiskers/whiskers-service'
import { fakeService } from './support/service'

const SECRET = 'webhook-secret-for-tests'
whiskersEnvConfig.github.webhookSecret = SECRET
const { botHandle } = whiskersEnvConfig.github

const received: { action: string; wanted: string }[] = []
const rerun: CheckRerunEvent[] = []
const queued: unknown[] = []
const mentions: unknown[] = []
const read: Mention[] = []
const decided: unknown[] = []
let isDatabaseDown = false
let isGithubDown = false
let isMentionBroken = false
let isCheckRefused = false
let isStopping = false

await fakeService({
  receivePullRequest: async ({ action }: { action: string }, wanted: string) => {
    if (isDatabaseDown) throw new Error('connection refused')
    received.push({ action, wanted })
    return wanted === 'none' ? undefined : { owner: 'acme', repo: 'shop', prNumber: 7 }
  },
  rerunCheck: async (event: CheckRerunEvent): Promise<CheckRerun[]> => {
    rerun.push(event)
    const one: CheckRerun = { prNumber: 7, state: 'started', message: 'Reviewing abc1234.' }
    return event.check_suite ? [one, { ...one, prNumber: 8, state: 'running' }] : [one]
  },
  answerMergeQueue: async (event: unknown) => {
    if (isCheckRefused) throw new Error('no answer from GitHub in 8s')
    queued.push(event)
    return 'success'
  },
  pullUnderCurrentName: async (ref: unknown) => ref,
  readMention: async (_ref: unknown, mention: Mention) => {
    if (isGithubDown) throw new Error('no answer from GitHub in 8s')
    read.push(mention)
    const { by, body } = mention
    return by.association === 'NONE' ? null : { author: by.login, body, thread: null }
  },
  runMention: async (ref: unknown) => {
    mentions.push(ref)
    if (isMentionBroken) throw new Error('connection refused')
  },
  applyDecision: async (ref: unknown) => {
    decided.push(ref)
  },
  isShuttingDown: () => isStopping,
})

const { webhookRoutes } = await import('../src/routes/webhooks')

const deliver = (event: string, payload: unknown, headers: Record<string, string> = {}) => {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload)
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
  for (const calls of [received, rerun, queued, mentions, read, decided]) calls.length = 0
  isDatabaseDown = false
  isGithubDown = false
  isMentionBroken = false
  isCheckRefused = false
})
// The mock above outlives this file.
afterEach(() => {
  isStopping = false
})

describe('a pull_request webhook', () => {
  test.each([
    ['opened', 'push', {}],
    ['synchronize', 'push', {}],
    ['reopened', 'push', {}],
    ['ready_for_review', 'push', {}],
    ['closed', 'none', {}],
    ['converted_to_draft', 'none', {}],
    ['stacked', 'none', {}],
    ['labeled', 'none', {}],
    ['edited', 'none', { changes: { title: { from: 'Old' } } }],
    ['edited', 'whole_diff', { changes: { base: { ref: { from: 'main' } } } }],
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

  test('that is no JSON is told so, and asks for nothing', async () => {
    const event = JSON.stringify(pullRequest('opened'))
    for (const body of [`payload=${encodeURIComponent(event)}`, event.slice(0, -9), 'null']) {
      const response = await deliver('pull_request', body)
      expect(response.status).toBe(400)
      expect(await response.text()).toContain('application/json')
    }
    expect(received).toEqual([])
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
    const one = await deliver('check_run', { action: 'rerequested', ...run })
    expect(await one.json()).toEqual({ ok: true, reviews: [{ prNumber: 7, state: 'started' }] })
    const all = await deliver('check_suite', { action: 'rerequested', ...suite })
    expect(await all.json()).toMatchObject({
      reviews: [
        { prNumber: 7, state: 'started' },
        { prNumber: 8, state: 'running' },
      ],
    })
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

describe('a merge queue', () => {
  const group = {
    head_sha: 'e'.repeat(40),
    head_ref: `refs/heads/gh-readonly-queue/main/pr-7-${'0'.repeat(40)}`,
    base_sha: '0'.repeat(40),
    base_ref: 'refs/heads/main',
  }
  const ask = (patch: Record<string, unknown> = {}) =>
    deliver('merge_group', { action: 'checks_requested', merge_group: group, repository, ...patch })

  test('that asks for its checks gets ours at once', async () => {
    const response = await ask()
    expect([response.status, await response.json()]).toEqual([200, { ok: true, check: 'success' }])
    expect(queued).toMatchObject([{ merge_group: { head_sha: group.head_sha } }])
  })

  test('that is done with a commit, or says nothing we can read, gets none', async () => {
    for (const patch of [{ action: 'destroyed', reason: 'merged' }, { merge_group: undefined }]) {
      expect((await ask(patch)).status).toBe(200)
    }
    expect(queued).toEqual([])
  })

  test('whose check GitHub did not take is a failed delivery, and asks again', async () => {
    isCheckRefused = true
    expect((await ask()).status).toBe(503)
    isCheckRefused = false
    expect((await ask()).status).toBe(200)
  })
})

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
const resolved = {
  action: 'resolved',
  thread: { comments: [{ user: { login: `${botHandle}[bot]` } }] },
  pull_request: { number: 7 },
  sender: { login: 'ana' },
  repository,
}

describe('a mention', () => {
  test('is answered once, also when its delivery is repeated', async () => {
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-1' })
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-1' })
    expect(mentions).toEqual([{ owner: 'acme', repo: 'shop', prNumber: 7 }])
    await deliver('issue_comment', comment, { 'x-github-delivery': 'delivery-2' })
    expect(mentions).toHaveLength(2)
  })

  test('is a failed delivery while GitHub does not say who wrote it, and heard the next time', async () => {
    const same = { 'x-github-delivery': 'delivery-4' }
    isGithubDown = true
    expect((await deliver('issue_comment', comment, same)).status).toBe(500)
    isGithubDown = false
    expect((await deliver('issue_comment', comment, same)).status).toBe(200)
    expect(mentions).toHaveLength(1)
  })

  test('on a line comes with the thread it was typed on', async () => {
    const typed = { ...comment.comment, path: 'src/cart.ts', line: 11, in_reply_to_id: 40 }
    const { issue: _, ...rest } = comment
    const event = { ...rest, pull_request: { number: 7 }, comment: typed }
    await deliver('pull_request_review_comment', event)
    expect(read[0]?.comment).toMatchObject({ path: 'src/cart.ts', line: 11, in_reply_to_id: 40 })
    await deliver('issue_comment', comment)
    expect(read[1]?.comment).toBeNull()
  })

  test('from anybody but an insider is refused, and GitHub is told so', async () => {
    const stranger = { ...comment.comment, author_association: 'NONE' }
    const response = await deliver('issue_comment', { ...comment, comment: stranger })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ ok: true, refused: expect.any(String) })
    expect(mentions).toEqual([])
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
    const same = { 'x-github-delivery': 'delivery-that-broke' }
    isMentionBroken = true
    await deliver('issue_comment', comment, same)
    isMentionBroken = false
    await deliver('issue_comment', comment, same)
    expect(mentions).toHaveLength(2)
  })
})

describe('a worker that stops', () => {
  test.each([
    ['issue_comment', comment],
    ['pull_request_review_thread', resolved],
  ])(
    'leaves a new %s to the next one, which GitHub is asked to send it to',
    async (event, payload) => {
      const same = { 'x-github-delivery': `late-${event}` }
      isStopping = true
      expect((await deliver(event, payload, same)).status).toBe(503)
      expect([...mentions, ...decided]).toEqual([])
      isStopping = false
      expect((await deliver(event, payload, same)).status).toBe(200)
      expect([...mentions, ...decided]).toHaveLength(1)
    },
  )

  test('still takes a push, which waits in the database', async () => {
    isStopping = true
    expect((await deliver('pull_request', pullRequest('synchronize'))).status).toBe(200)
    expect(received).toHaveLength(1)
  })
})
