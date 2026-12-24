import { beforeEach, describe, expect, test } from 'bun:test'
import { apiKey, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { createApiKey, getApiKeysForUser, resolveApiKey, revokeApiKey, verifyApiKey } from '../src'

const lastUsed = async () => (await db.select().from(apiKey))[0]?.lastUsedAt

beforeEach(async () => {
  await emptyTestDatabase(db)
  for (const id of ['ana', 'bo']) {
    await db.insert(user).values({ id, name: id, email: `${id}@netko.test` })
  }
})

describe('an API key', () => {
  test('is readable once: neither the database nor the list can give it back', async () => {
    const { key } = await createApiKey('ana', { name: 'ci', scope: 'read' })

    expect(key).toMatch(/^cw_[\w-]{32}$/)
    expect(JSON.stringify(await db.select().from(apiKey))).not.toContain(key)
    const [listed] = await getApiKeysForUser('ana')
    expect(listed).toMatchObject({ name: 'ci', scope: 'read', prefix: key.slice(0, 10) })
    expect(listed).not.toHaveProperty('hash')
  })

  test('answers for the person and the scope it was made with', async () => {
    const { key, id } = await createApiKey('ana', { name: 'agent', scope: 'loop' })

    expect(await resolveApiKey(key)).toEqual({
      keyId: id,
      name: 'agent',
      userId: 'ana',
      scope: 'loop',
    })
    expect(await verifyApiKey(key)).toBe('ana')
  })

  test('has to match whole', async () => {
    const { key } = await createApiKey('ana', { name: 'ci', scope: 'read' })

    for (const other of ['', 'cw_', key.slice(0, -1), `${key}x`, key.slice('cw_'.length)]) {
      expect(await verifyApiKey(other)).toBeNull()
    }
  })

  test('stops working the moment its owner revokes it, and only its owner can', async () => {
    const { key, id } = await createApiKey('ana', { name: 'ci', scope: 'read' })

    expect(await revokeApiKey('bo', id)).toBe(false)
    expect(await verifyApiKey(key)).toBe('ana')

    expect(await revokeApiKey('ana', id)).toBe(true)
    expect(await verifyApiKey(key)).toBeNull()
    expect(await revokeApiKey('ana', id)).toBe(false)
  })

  test('records when it was last used, at most once a minute', async () => {
    const { key, id } = await createApiKey('ana', { name: 'ci', scope: 'read' })
    expect(await lastUsed()).toBeNull()

    await verifyApiKey(key)
    const first = await lastUsed()
    expect(first).toBeInstanceOf(Date)
    await verifyApiKey(key)
    expect(await lastUsed()).toEqual(first ?? null)

    const anHourAgo = new Date(Date.now() - 60 * 60_000)
    await db.update(apiKey).set({ lastUsedAt: anHourAgo }).where(eq(apiKey.id, id))
    await verifyApiKey(key)
    expect((await lastUsed())?.getTime()).toBeGreaterThan(anHourAgo.getTime())
  })
})
