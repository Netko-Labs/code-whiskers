import { beforeAll, expect, test } from 'bun:test'
import { organization, organizationMember, repository, user } from '@code-whiskers/studio-domain'
import { db } from './setup/database'
import { fakeService, signedInAs } from './support/service'

await fakeService({
  auth: signedInAs(() => ({ id: 'juan' })),
})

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

const send = (method: string, path: string, body?: object) =>
  app.handle(
    new Request(`http://studio.test/api${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      ...(body && { body: JSON.stringify(body) }),
    }),
  )

const SNOOZED = { scope: 'acme/shop', itemKind: 'issue', itemRef: '1', status: 'snoozed' }

test.each([
  ['GET', `/triage/activity${asked}`, undefined, 'NUL'],
  ['GET', `/triage/comments${asked}`, undefined, 'NUL'],
  ['POST', '/triage', { ...ITEM, status: 'dismissed' }, 'NUL'],
  ['POST', '/triage/comments', { ...ITEM, itemRef: 'src/a.ts:a', body: 'a\0b' }, 'NUL'],
  ['POST', '/keys', { name: 'a\0b', scope: 'read' }, 'NUL'],
  ['POST', '/triage', { ...SNOOZED, snoozedUntil: '0000-01-01T00:00:00Z' }, 'date'],
  ['POST', '/triage', { ...SNOOZED, snoozedUntil: '+275760-09-13T00:00:00Z' }, 'date'],
])(
  'what Postgres cannot store is a bad request, not a fault of ours: %s %s',
  async (method, path, body, reason) => {
    const answer = await send(method, path, body)
    expect(answer.status).toBe(422)
    expect(await answer.text()).toContain(reason)
  },
)

test('a comment that is too long is refused with how long it may be', async () => {
  const comment = { ...ITEM, itemRef: 'src/a.ts:a', body: 'x'.repeat(4_001) }
  const answer = await send('POST', '/triage/comments', comment)
  expect(answer.status).toBe(422)
  expect(await answer.json()).toMatchObject({ detail: 'Keep it under 4,000 characters.' })
})
