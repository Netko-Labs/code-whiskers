import { afterAll, describe, expect, mock, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

const { internalToken } = whiskersEnvConfig.app
whiskersEnvConfig.app.internalToken = 'internal-test-token'
afterAll(() => {
  whiskersEnvConfig.app.internalToken = internalToken
})

let isDatabaseUp = true
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  pingDatabase: async () => isDatabaseUp,
}))

const { healthRoutes } = await import('../src/routes/health')

const ask = (authorization?: string) =>
  healthRoutes.handle(
    new Request('http://whiskers.test/health', { headers: authorization ? { authorization } : {} }),
  )

const checksFor = async (authorization?: string) => (await (await ask(authorization)).json()).checks

describe('GET /health', () => {
  test('is open, and says nothing about a token nobody showed', async () => {
    expect((await ask()).status).toBe(200)
    expect(await checksFor()).toEqual({ database: true })
  })

  test('tells studio whether the closed routes would take its token', async () => {
    expect(await checksFor('Bearer internal-test-token')).toEqual({ database: true, token: true })
    expect(await checksFor('Bearer something else')).toEqual({ database: true, token: false })
  })

  test('goes by the database alone: a wrong token restarts no worker', async () => {
    expect((await ask('Bearer something else')).status).toBe(200)
    isDatabaseUp = false
    expect((await ask('Bearer internal-test-token')).status).toBe(503)
    isDatabaseUp = true
  })
})
