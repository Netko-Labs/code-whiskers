import { beforeEach, describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { app } from '@code-whiskers/whiskers-api'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { headOf, logged, REPOSITORY, refused, until, WEBHOOK_SECRET, written } from './setup'

const CHECKS = 'POST /repos/acme/shop/check-runs'
const PING = '{"zen":"Keep it logically awesome."}'

const sign = (body: string, secret = WEBHOOK_SECRET, algorithm = 'sha256') =>
  `${algorithm}=${createHmac(algorithm, secret).update(body).digest('hex')}`

const post = (event: string, body: string, signature: string | null) =>
  app.handle(
    new Request('http://whiskers.test/webhooks/github', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-github-event': event,
        ...(signature !== null && { 'x-hub-signature-256': signature }),
      },
      body,
    }),
  )

async function deliver(event: string, payload: Record<string, unknown>): Promise<void> {
  const body = JSON.stringify({ repository: REPOSITORY, sender: { login: 'ana' }, ...payload })
  const answer = await post(event, body, sign(body))
  expect(answer.status).toBe(200)
}

const pullRequest = (action: string, number: number, patch: Record<string, unknown> = {}) =>
  deliver('pull_request', { action, number, ...patch })

const reviewed = () =>
  written.filter(({ call }) => call === CHECKS).map(({ body }) => body.head_sha)
const isReviewed = (number: number) =>
  until(`a check on #${number}`, () => reviewed().includes(headOf(number)))

beforeEach(() => {
  written.length = 0
  logged.length = 0
  refused.clear()
})

describe('who may knock', () => {
  test("GitHub's own signature opens the door", async () => {
    expect((await post('ping', PING, sign(PING))).status).toBe(200)
  })

  test.each([
    ['no signature', null],
    ['an empty signature', ''],
    ['the signature of another secret', sign(PING, 'another-secret')],
    ['the signature of another body', sign(`${PING} `)],
    ['a SHA-1 signature', sign(PING, WEBHOOK_SECRET, 'sha1')],
    ['a signature cut short', sign(PING).slice(0, -2)],
    ['64 characters that are not hex', `sha256=${'z'.repeat(64)}`],
    ['64 characters outside ASCII', `sha256=${'é'.repeat(64)}`],
  ])('%s does not', async (_what, signature) => {
    expect((await post('ping', PING, signature)).status).toBe(401)
  })

  test('in production nothing does while the worker has no secret to check against', async () => {
    whiskersEnvConfig.app.dev = false
    whiskersEnvConfig.github.webhookSecret = ''
    try {
      for (const signature of [null, sign(PING), sign(PING, '')]) {
        expect((await post('ping', PING, signature)).status).toBe(401)
      }
    } finally {
      whiskersEnvConfig.app.dev = true
      whiskersEnvConfig.github.webhookSecret = WEBHOOK_SECRET
    }
  })
})

describe('a pull request', () => {
  test.each([
    ['opened', 1],
    ['synchronize', 2],
    ['reopened', 3],
    ['ready_for_review', 4],
  ])('%s is reviewed, and GitHub shows a check on that push', async (action, number) => {
    await pullRequest(action, number)
    await isReviewed(number)
  })

  // The App merges for agents, and what it merges into may be the branch of another pull request.
  test('that grew by a merge of the App is reviewed like after any push', async () => {
    await pullRequest('synchronize', 12, { sender: { login: 'code-whiskers[bot]' } })
    await isReviewed(12)
  })

  test('anything else is acknowledged and starts nothing', async () => {
    const left = [10, 11, 13, 14].map(headOf)
    await pullRequest('labeled', 10)
    await pullRequest('closed', 11)
    await deliver('push', { ref: 'refs/heads/main', number: 13 })
    await deliver('star', { action: 'created', number: 14 })

    await pullRequest('opened', 15)
    await isReviewed(15)
    expect(reviewed().filter((head) => left.includes(String(head)))).toEqual([])
  })

  test('is reviewed even when GitHub refuses the check, and the log says why', async () => {
    refused.add(CHECKS)
    await pullRequest('opened', 16)

    const warning = await until('a warning about the check', () =>
      logged.find(({ level, message }) => level === 'warn' && message.includes('Checks')),
    )
    expect(warning.fields).toContain('Resource not accessible by integration')
    await until('word from the review on the pull request', () =>
      written.some(({ call }) => call === 'POST /repos/acme/shop/issues/16/comments'),
    )
  })
})

describe('a merge queue', () => {
  const Queued = 'e'.repeat(40)
  const ask = async () => {
    const body = JSON.stringify({
      action: 'checks_requested',
      merge_group: {
        head_sha: Queued,
        head_ref: `refs/heads/gh-readonly-queue/main/pr-60-${Queued}`,
      },
      repository: { ...REPOSITORY, full_name: 'acme/shop' },
    })
    return (await post('merge_group', body, sign(body))).status
  }

  test('is not left waiting for our check on the commit it built', async () => {
    expect(await ask()).toBe(200)
    // The review of another test may still write.
    expect(written.filter(({ body }) => body.head_sha === Queued)).toMatchObject([
      {
        call: CHECKS,
        body: { head_sha: Queued, status: 'completed', conclusion: 'neutral', external_id: '60' },
      },
    ])
  })

  test('asks again when GitHub does not take the check', async () => {
    refused.add(CHECKS)
    expect(await ask()).toBe(503)
  })
})

describe('a mention', () => {
  const comment = (id: number, patch: Record<string, unknown> = {}) => ({
    id,
    body: '@code-whiskers review',
    author_association: 'MEMBER',
    user: { login: 'ana', type: 'User' },
    ...patch,
  })
  const onPullRequest = (number: number) => ({ number, pull_request: {} })
  const heard = () =>
    written.flatMap(({ call }) => call.match(/comments\/(\d+)\/reactions$/)?.[1] ?? []).map(Number)
  const isHeard = (id: number) => until(`a reaction to comment ${id}`, () => heard().includes(id))

  test.each(['OWNER', 'MEMBER', 'COLLABORATOR'])('from an %s is heard', async (association) => {
    const id = 100 + association.length
    await deliver('issue_comment', {
      action: 'created',
      issue: onPullRequest(20),
      comment: comment(id, { author_association: association }),
    })
    await isHeard(id)
  })

  test('in a review thread is heard too', async () => {
    await deliver('pull_request_review_comment', {
      action: 'created',
      pull_request: { number: 21 },
      comment: comment(200, { path: 'src/cart.ts', line: 3 }),
    })
    await isHeard(200)
  })

  test('from an outsider, a bot, a plain issue, an edit or to someone else is not', async () => {
    const say = (patch: Record<string, unknown>) =>
      deliver('issue_comment', { action: 'created', issue: onPullRequest(22), ...patch })

    await say({ comment: comment(300, { author_association: 'CONTRIBUTOR' }) })
    await say({ comment: comment(301, { author_association: 'NONE' }) })
    await say({ comment: comment(302, { user: { login: 'other[bot]', type: 'Bot' } }) })
    await say({ comment: comment(303), issue: { number: 22 } })
    await say({ comment: comment(304), action: 'edited' })
    await say({ comment: comment(305, { body: 'review, please' }) })
    await say({ comment: comment(306, { body: '@code-whiskers-fan review' }) })

    await say({ comment: comment(307) })
    await isHeard(307)
    expect(heard()).toEqual([307])
  })
})
