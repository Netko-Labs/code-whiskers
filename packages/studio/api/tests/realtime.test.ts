import { describe, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { busInto, fakeService, signedInAs } from './support/service'

// Config is parsed once per process; another test file may have loaded it first.
studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const published: string[][] = []
let sessionUser: { id: string } | null = null

await fakeService({
  realtimeBus: busInto(published),
  auth: signedInAs(() => sessionUser),
  hasInstanceAccess: async (userId: string) => userId !== 'outsider',
})

const { internalRoutes } = await import('../src/routes/internal')
const { realtimeCallerOf } = await import('../src/shared')

const postEvents = (body: unknown, token = 'internal-test-token') =>
  internalRoutes.handle(
    new Request('http://studio.test/internal/events', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )

describe('POST /internal/events', () => {
  test('whiskers announces a change and the bus carries it', async () => {
    expect((await postEvents({ topics: ['reviews', 'issues'] })).status).toBe(200)
    expect(published.at(-1)).toEqual(['reviews', 'issues'])
  })

  test('a wrong token publishes nothing', async () => {
    const before = published.length
    expect((await postEvents({ topics: ['reviews'] }, 'nope')).status).toBe(401)
    const sameLengthInMoreBytes = 'é'.repeat('internal-test-token'.length)
    expect((await postEvents({ topics: ['reviews'] }, sameLengthInMoreBytes)).status).toBe(401)
    expect(published).toHaveLength(before)
  })

  test('nor does any token while studio has none of its own', async () => {
    const before = published.length
    studioEnvConfig.whiskers.internalToken = ''
    try {
      for (const token of ['', 'undefined', 'internal-test-token']) {
        expect((await postEvents({ topics: ['reviews'] }, token)).status).toBe(401)
      }
    } finally {
      studioEnvConfig.whiskers.internalToken = 'internal-test-token'
    }
    expect(published).toHaveLength(before)
  })

  test('an unknown topic is refused', async () => {
    expect((await postEvents({ topics: ['payroll'] })).status).toBe(422)
  })
})

describe('realtimeCallerOf', () => {
  test('a member with a session may open the socket, until the session expires', async () => {
    sessionUser = { id: 'u1' }
    expect(await realtimeCallerOf(new Headers())).toEqual({
      sessionId: 'of-u1',
      userId: 'u1',
      expiresAt: new Date('2030-01-01T00:00:00.000Z'),
    })
  })

  test('no session, or no access to this instance, may not, and the socket can say which', async () => {
    sessionUser = null
    expect(await realtimeCallerOf(new Headers())).toBe('signed-out')
    sessionUser = { id: 'outsider' }
    expect(await realtimeCallerOf(new Headers())).toBe('no-access')
  })
})
