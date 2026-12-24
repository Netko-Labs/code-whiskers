import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import * as service from '@code-whiskers/whiskers-service'
import { internalRoutes } from '../src/routes/internal'
import { webhookRoutes } from '../src/routes/webhooks'

const TOKEN = 'internal-test-token'
const SECRET = 'webhook-test-secret'
const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }

let decided: ReturnType<typeof spyOn>
let heard: ReturnType<typeof spyOn>

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = TOKEN
  whiskersEnvConfig.github.webhookSecret = SECRET
  decided = spyOn(service, 'applyDecision').mockResolvedValue({ state: 'moved' })
  heard = spyOn(service, 'threadEventArrived').mockImplementation(() => {})
})
afterEach(() => mock.restore())

describe('a conversation resolved on GitHub', () => {
  const event = (over: { action?: string; opener?: string; sender?: string } = {}) => ({
    action: over.action ?? 'resolved',
    thread: {
      node_id: 'PRRT_1',
      comments: [{ user: { login: over.opener ?? 'code-whiskers[bot]' } }],
    },
    pull_request: { number: REF.prNumber },
    repository: { name: REF.repo, owner: { login: REF.owner } },
    sender: { login: over.sender ?? 'ana' },
  })
  const send = async (payload: unknown) => {
    const body = JSON.stringify(payload)
    const response = await webhookRoutes.handle(
      new Request('http://whiskers.test/webhooks/github', {
        method: 'POST',
        headers: {
          'x-github-event': 'pull_request_review_thread',
          'x-hub-signature-256': `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`,
        },
        body,
      }),
    )
    return await response.json()
  }

  test.each(['resolved', 'unresolved'])('%s: the verdict is weighed again', async (action) => {
    expect(await send(event({ action }))).toEqual({ ok: true, queued: REF })
    expect(decided).toHaveBeenCalledTimes(1)
    expect(decided).toHaveBeenCalledWith(REF)
  })

  test('by the bot itself, or not on a finding, changes nothing', async () => {
    expect(await send(event({ sender: 'code-whiskers[bot]' }))).toEqual({ ok: true })
    expect(await send(event({ opener: 'ben' }))).toEqual({ ok: true })
    expect(decided).not.toHaveBeenCalled()
  })

  test('tells the scan that these events reach the worker, whoever caused them', async () => {
    await send(event({ sender: 'code-whiskers[bot]' }))
    expect(heard).toHaveBeenCalledTimes(1)
  })
})

describe('POST /internal/reviews/recompute', () => {
  const finding = { repo: 'acme/shop', file: 'src/cart.ts', title: 'Totals skip the last item' }
  const post = (body: unknown, token?: string) =>
    internalRoutes.handle(
      new Request('http://whiskers.test/internal/reviews/recompute', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token && { authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
      }),
    )

  test('says how many pull requests the decision reaches', async () => {
    const applied = spyOn(service, 'applyConsoleDecision').mockResolvedValue([REF])
    const response = await post(finding, TOKEN)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, queued: 1 })
    expect(applied).toHaveBeenCalledWith(finding)
  })

  test('is studio only, and refuses half a finding or no repository', async () => {
    const applied = spyOn(service, 'applyConsoleDecision').mockResolvedValue([])
    expect((await post(finding)).status).toBe(401)
    expect((await post(finding, 'internal-test-tokeX')).status).toBe(401)
    expect((await post({ repo: finding.repo, file: finding.file }, TOKEN)).status).toBe(422)
    expect((await post({ ...finding, repo: 'shop' }, TOKEN)).status).toBe(422)
    expect(applied).not.toHaveBeenCalled()
    expect((await post({ repo: finding.repo }, TOKEN)).status).toBe(200)
  })
})

describe('a worker that is being replaced', () => {
  const reply = { pr: 'acme/shop#41', id: 'wf_7c1e', kind: 'disagree', message: 'No.', agent: 'ci' }

  test.each([
    ['a decision', 'applyConsoleDecision', 'reviews/recompute', { repo: 'acme/shop' }],
    ["an agent's reply", 'postAgentReply', 'loop/reply', reply],
  ] as const)('leaves %s to the next one, and says so', async (_, work, path, body) => {
    const done = spyOn(service, work)
    spyOn(service, 'isShuttingDown').mockReturnValue(true)
    const response = await internalRoutes.handle(
      new Request(`http://whiskers.test/internal/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify(body),
      }),
    )
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'shutting down' })
    expect(done).not.toHaveBeenCalled()
  })
})
