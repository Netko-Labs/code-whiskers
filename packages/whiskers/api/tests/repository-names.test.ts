import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Project } from '@code-whiskers/whiskers-domain'
import * as service from '@code-whiskers/whiskers-service'
import { deployRoutes } from '../src/routes/deploys'
import { internalRoutes } from '../src/routes/internal'
import { webhookRoutes } from '../src/routes/webhooks'

const SECRET = 'webhook-test-secret'
const TOKEN = 'internal-test-token'
const RENAMED = {
  action: 'renamed',
  installation: { id: 50 },
  repository: { id: 9001, name: 'store', owner: { id: 5, login: 'acme' } },
}

const before = { ...whiskersEnvConfig.app, secret: whiskersEnvConfig.github.webhookSecret }
let heard: ReturnType<typeof spyOn>
let looked: ReturnType<typeof spyOn>

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = TOKEN
  whiskersEnvConfig.github.webhookSecret = SECRET
  heard = spyOn(service, 'hearNames').mockResolvedValue()
  looked = spyOn(service, 'lookSoonAt').mockReturnValue()
})
afterEach(() => {
  whiskersEnvConfig.app.internalToken = before.internalToken
  whiskersEnvConfig.github.webhookSecret = before.secret
  mock.restore()
})

const post = (path: string, body: unknown, headers: Record<string, string>) =>
  new Request(`http://whiskers.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

describe('a webhook', () => {
  const deliver = async (event: string, payload: unknown) => {
    const signature = createHmac('sha256', SECRET).update(JSON.stringify(payload)).digest('hex')
    const headers = { 'x-github-event': event, 'x-hub-signature-256': `sha256=${signature}` }
    return (await webhookRoutes.handle(post('/webhooks/github', payload, headers))).status
  }

  test.each(['repository', 'push', 'installation_repositories'])(
    'is listened to for names, whatever it is about: %s',
    async (event) => {
      spyOn(service, 'isInstallationApproved').mockResolvedValue(true)
      expect(await deliver(event, RENAMED)).toBe(200)
      expect(heard).toHaveBeenCalledWith(expect.objectContaining(RENAMED))
    },
  )

  test('is compared with what we know before its own handler gives our rows the new name', async () => {
    spyOn(service, 'isInstallationApproved').mockResolvedValue(true)
    const received = spyOn(service, 'receivePullRequest').mockResolvedValue(undefined)
    const compared = Promise.withResolvers<void>()
    heard.mockReturnValue(compared.promise)
    const answer = deliver('pull_request', { ...RENAMED, action: 'closed', number: 7 })
    await Bun.sleep(5)
    expect(received).not.toHaveBeenCalled()
    compared.resolve()
    expect(await answer).toBe(200)
    expect(received).toHaveBeenCalledTimes(1)
  })

  test('from an installation that nobody let in is not', async () => {
    spyOn(service, 'isInstallationApproved').mockResolvedValue(false)
    expect(await deliver('repository', RENAMED)).toBe(200)
    expect(heard).not.toHaveBeenCalled()
  })
})

describe('POST /internal/repositories/renamed', () => {
  const tell = async (body: unknown, token?: string) => {
    const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {}
    return (await internalRoutes.handle(post('/internal/repositories/renamed', body, headers)))
      .status
  }

  test('has the worker look at each account that studio names', async () => {
    expect(await tell({ accounts: [5, 9] }, TOKEN)).toBe(200)
    expect(looked.mock.calls).toEqual([[5], [9]])
  })

  test('is for studio alone, and for accounts by their id', async () => {
    expect(await tell({ accounts: [5] })).toBe(401)
    expect(await tell({ accounts: ['acme'] }, TOKEN)).toBe(422)
    expect(looked).not.toHaveBeenCalled()
  })
})

describe('a deploy report under a name that is not the link’s', () => {
  const report = async (outcome: service.DeployOutcome, repository = 'acme/store') => {
    const project = { id: '7', name: 'web' } as Project
    spyOn(service, 'resolveProject').mockResolvedValue(project)
    spyOn(service, 'recordDeploy').mockResolvedValue(outcome)
    const body = { version: '1.4.0', environment: 'production', repository }
    return deployRoutes.handle(post('/api/7/deploys', body, { authorization: 'DSN k' }))
  }

  test('that is another repository’s is refused for good', async () => {
    const error = "repository must be acme/shop, the project's own"
    const response = await report({ ok: false, status: 422, error })
    expect(response.status).toBe(422)
    expect(response.headers.get('retry-after')).toBeNull()
    expect(await response.json()).toEqual({ error })
  })

  test.each(['../user', 'acme/..', './shop', 'acme/.'])(
    'that is no name is not looked for: %s',
    async (name) => {
      const error = "repository must be acme/shop, the project's own"
      expect((await report({ ok: false, status: 422, error }, name)).status).toBe(422)
      expect(service.recordDeploy).not.toHaveBeenCalled()
    },
  )

  test.each([503, 429] as const)(
    'that GitHub says nothing of may come again, and hears when: %s',
    async (status) => {
      const refusal = { ok: false, status, waitSeconds: 30, error: 'GitHub did not say' } as const
      const response = await report(refusal)
      expect(response.status).toBe(status)
      expect(response.headers.get('retry-after')).toBe('30')
      expect(await response.json()).toEqual({ error: refusal.error })
    },
  )
})
