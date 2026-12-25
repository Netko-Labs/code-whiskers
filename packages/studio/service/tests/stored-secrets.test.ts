import { beforeEach, describe, expect, test } from 'bun:test'
import { setting, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { getReviewerSecrets, getReviewerSettings, setReviewerCredential } from '../src'

const SECRET = 'sk-or-v1-0123456789'
const STORED_UNDER_ANOTHER_KEY = [16, 16, SECRET.length]
  .map((bytes) => 'a7'.repeat(bytes))
  .join(':')
const store = (value: string | null) =>
  setReviewerCredential('ana', { name: 'OPENROUTER_API_KEY', value })
const storedValue = async () => String((await db.select().from(setting))[0]?.value)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'ana', name: 'ana', email: 'ana@netko.test' })
})

describe('a reviewer key saved in the console', () => {
  test('reaches the worker as it was typed, and nobody else', async () => {
    const answer = await store(SECRET)

    expect((await getReviewerSecrets()).credentials).toEqual({ OPENROUTER_API_KEY: SECRET })
    expect(JSON.stringify([answer, await getReviewerSettings()])).not.toContain(SECRET)
    expect(JSON.stringify(await db.select().from(setting))).not.toContain(SECRET)
  })

  test('never encrypts to the same text twice', async () => {
    await store(SECRET)
    const first = await storedValue()
    await store(SECRET)

    expect(await storedValue()).not.toBe(first)
    expect((await getReviewerSecrets()).credentials.OPENROUTER_API_KEY).toBe(SECRET)
  })

  test('is left out rather than handed over changed, when the stored text was altered', async () => {
    await store(SECRET)
    const [iv, tag, data = ''] = (await storedValue()).split(':')
    const altered = (data.startsWith('0') ? '1' : '0') + data.slice(1)
    await db.update(setting).set({ value: [iv, tag, altered].join(':') })

    expect((await getReviewerSecrets()).credentials).toEqual({})
  })

  test('says of itself whether it can still be read, for a changed ENCRYPTION_KEY loses it', async () => {
    const presence = async () => {
      const { credentials } = await getReviewerSettings()
      return credentials.find(({ name }) => name === 'OPENROUTER_API_KEY')
    }
    expect(await presence()).toMatchObject({ isSet: false, isReadable: false })
    await store(SECRET)
    expect(await presence()).toMatchObject({ isSet: true, isReadable: true })

    await db.update(setting).set({ value: STORED_UNDER_ANOTHER_KEY })
    expect(await presence()).toMatchObject({ isSet: true, isReadable: false })
    await store(SECRET)
    expect(await presence()).toMatchObject({ isSet: true, isReadable: true })
  })

  test('is gone once removed', async () => {
    await store(SECRET)
    await store(null)

    expect(await db.select().from(setting)).toEqual([])
    expect((await getReviewerSecrets()).credentials).toEqual({})
  })
})
