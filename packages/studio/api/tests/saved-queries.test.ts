import { beforeEach, describe, expect, test } from 'bun:test'
import { fakeService, signedInAs } from './support/service'

const QUERY_ID = '0b9d2b64-5b53-4a3f-9d3c-2a4f2f0e6a11'
const TEAMLESS_ID = '8e2f7f6d-0c1a-4a5e-8d0b-6b1f3c9d2e47'
const FOREIGN_TEAM = 99
const updates: { userId: string; id: string; patch: unknown }[] = []
const created: unknown[] = []
let sessionUser: { id: string } | null = null
let hasAccess = true

await fakeService({
  auth: signedInAs(() => sessionUser),
  hasInstanceAccess: async () => hasAccess,
  createSavedQuery: async (_userId: string, input: { installationId: number | null }) => {
    if (input.installationId === FOREIGN_TEAM) return null
    created.push(input)
    return { id: QUERY_ID }
  },
  updateSavedQuery: async (userId: string, id: string, patch: { installationId?: number }) => {
    if (userId !== 'owner') return 'missing'
    if (id === TEAMLESS_ID) return 'no-team'
    if (patch.installationId === FOREIGN_TEAM) return 'not-a-member'
    updates.push({ userId, id, patch })
    return 'done'
  },
})

const { savedQueryRoutes } = await import('../src/routes/saved-queries')

const send = (method: string, path: string, body?: unknown) =>
  savedQueryRoutes.handle(
    new Request(`http://studio.test/saved-queries${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )

describe('saved queries', () => {
  beforeEach(() => {
    updates.length = 0
    created.length = 0
    sessionUser = { id: 'owner' }
    hasAccess = true
  })

  test('renaming needs a session', async () => {
    sessionUser = null
    const response = await send('PATCH', `/${QUERY_ID}`, { name: 'Checkout errors' })
    expect(response.status).toBe(401)
    expect(updates).toHaveLength(0)
  })

  test('nothing is stored for whoever signed in and may see nothing here', async () => {
    hasAccess = false
    const view = { name: 'Checkout errors', section: 'issues' }
    expect((await send('POST', '', view)).status).toBe(403)
    expect(created).toHaveLength(0)
    hasAccess = true
    expect((await send('POST', '', view)).status).toBe(200)
  })

  test("someone else's view is not found, not renamed", async () => {
    sessionUser = { id: 'stranger' }
    const response = await send('PATCH', `/${QUERY_ID}`, { name: 'Mine now' })
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ message: 'it is not there any more' })
  })

  test('the owner renames with a trimmed name; a blank one is refused', async () => {
    expect((await send('PATCH', `/${QUERY_ID}`, { name: '  Slow checkout  ' })).status).toBe(200)
    expect(updates).toEqual([{ userId: 'owner', id: QUERY_ID, patch: { name: 'Slow checkout' } }])
    expect((await send('PATCH', `/${QUERY_ID}`, { name: '   ' })).status).toBe(422)
  })

  test('the explorer search is stored as params; an oversized one is refused', async () => {
    const params = { levels: ['error'], attrs: { 'http.route': '/pay' }, range: '1h' }
    const ok = await send('POST', '', { name: 'Pay errors', section: 'live-logs', params })
    expect(ok.status).toBe(200)
    expect(created[0]).toMatchObject({ section: 'live-logs', params })
    const huge = await send('POST', '', {
      name: 'Too much',
      section: 'live-logs',
      params: { q: 'x'.repeat(5_000) },
    })
    expect(huge.status).toBe(422)
  })

  test('sharing needs a team, its own or a new one, and one the owner belongs to', async () => {
    expect((await send('PATCH', `/${QUERY_ID}`, { isShared: true })).status).toBe(200)
    expect(updates.at(-1)?.patch).toEqual({ isShared: true })
    const teamless = await send('PATCH', `/${TEAMLESS_ID}`, { isShared: true })
    expect(teamless.status).toBe(422)
    expect(await teamless.json()).toEqual({ message: 'pick the organization to share it with' })
    const foreign = { isShared: true, installationId: FOREIGN_TEAM }
    const refused = await send('PATCH', `/${QUERY_ID}`, foreign)
    expect(refused.status).toBe(403)
    const message = 'you are not a member of the organization it is shared with'
    expect(await refused.json()).toEqual({ message })
    const view = { name: 'Pay errors', section: 'issues', params: { q: 'pay' } }
    expect((await send('POST', '', { ...view, ...foreign })).status).toBe(403)
    expect((await send('POST', '', { ...view, isShared: true })).status).toBe(422)
    const shared = { isShared: true, installationId: 7 }
    expect((await send('PATCH', `/${QUERY_ID}`, shared)).status).toBe(200)
    expect(updates.at(-1)?.patch).toEqual(shared)
  })

  test('a patch that changes nothing is refused', async () => {
    expect((await send('PATCH', `/${QUERY_ID}`, {})).status).toBe(422)
  })
})
