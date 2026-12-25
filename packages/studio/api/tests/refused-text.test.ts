import { beforeAll, expect, mock, test } from 'bun:test'
import { organization, organizationMember, repository, user } from '@code-whiskers/studio-domain'
import { db } from './setup/database'

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  auth: {
    api: {
      getSession: async () => ({
        user: { id: 'juan' },
        session: { expiresAt: '2030-01-01T00:00:00.000Z' },
      }),
    },
  },
}))

const { app } = await import('../src/app')

beforeAll(async () => {
  await db.insert(user).values({ id: 'juan', name: 'Juan', email: 'juan@example.com' })
  await db
    .insert(organization)
    .values({ installationId: 1, login: 'acme', accountType: 'Organization' })
  await db.insert(organizationMember).values({ installationId: 1, userId: 'juan' })
  await db.insert(repository).values({ id: 10, installationId: 1, owner: 'acme', name: 'shop' })
})

const ITEM = { scope: 'acme/shop', itemKind: 'finding', itemRef: 'src/a.ts:a\0b' }
const asked = `?${new URLSearchParams(ITEM)}`

test.each([
  ['GET', `/triage/activity${asked}`, undefined],
  ['GET', `/triage/comments${asked}`, undefined],
  ['POST', '/triage', { ...ITEM, status: 'dismissed' }],
  ['POST', '/triage/comments', { ...ITEM, itemRef: 'src/a.ts:a', body: 'a\0b' }],
  ['POST', '/keys', { name: 'a\0b', scope: 'read' }],
])(
  'a text Postgres cannot store is a bad request, not a fault of ours: %s %s',
  async (method, path, body) => {
    const answer = await app.handle(
      new Request(`http://studio.test/api${path}`, {
        method,
        headers: { 'content-type': 'application/json' },
        ...(body && { body: JSON.stringify(body) }),
      }),
    )
    expect(answer.status).toBe(422)
    expect(await answer.text()).toContain('NUL')
  },
)
