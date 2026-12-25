import { beforeEach, expect, mock, test } from 'bun:test'

const realService = await import('@code-whiskers/studio-service')
const sync = mock(async (): Promise<unknown> => ({ organizations: 1 }))
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  auth: {
    api: {
      getSession: async () => ({
        user: { id: 'u1' },
        session: { expiresAt: '2030-01-01T00:00:00.000Z' },
      }),
    },
  },
  syncGithubInstallations: sync,
}))
const { app } = await import('../src/app')

const syncNow = () =>
  app.handle(new Request('http://studio.test/api/orgs/sync?fresh=1', { method: 'POST' }))

beforeEach(() => sync.mockReset())

test('a sync nobody could run says what is missing, as a refusal the console reads out', async () => {
  sync.mockRejectedValue(new realService.GithubUnasked('set GITHUB_APP_ID on the worker'))
  const refused = await syncNow()
  expect(refused.status).toBe(424)
  expect(await refused.text()).toBe('set GITHUB_APP_ID on the worker.')
})

test('any other failure stays one', async () => {
  sync.mockRejectedValue(new Error('Bad Gateway'))
  expect((await syncNow()).status).toBe(500)
})
