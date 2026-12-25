import { beforeEach, expect, mock, test } from 'bun:test'
import { GithubUnasked } from '@code-whiskers/studio-service'
import { fakeService, signedInAs } from './support/service'

const sync = mock(async (): Promise<unknown> => ({ organizations: 1 }))
const login = mock(async (): Promise<unknown> => ({ login: 'juan' }))
await fakeService({
  auth: signedInAs(() => ({ id: 'u1' })),
  syncGithubInstallations: sync,
  getGithubLogin: login,
})
const { app } = await import('../src/app')

const syncNow = () =>
  app.handle(new Request('http://studio.test/api/orgs/sync?fresh=1', { method: 'POST' }))

beforeEach(() => {
  sync.mockReset()
  login.mockReset()
})

test('a sync nobody could run says what is missing, as a refusal the console reads out', async () => {
  sync.mockRejectedValue(new GithubUnasked('set GITHUB_APP_ID on the worker'))
  const refused = await syncNow()
  expect(refused.status).toBe(424)
  expect(await refused.text()).toBe('set GITHUB_APP_ID on the worker.')
})

test('a GitHub that could not be asked who somebody is does not make them nobody', async () => {
  login.mockRejectedValue(new GithubUnasked('could not ask GitHub, try again in a moment'))
  const refused = await app.handle(new Request('http://studio.test/api/me/github'))
  expect(refused.status).toBe(424)
  expect(await refused.text()).toBe('could not ask GitHub, try again in a moment.')
})

test('any other failure stays one', async () => {
  sync.mockRejectedValue(new Error('Bad Gateway'))
  expect((await syncNow()).status).toBe(500)
})
