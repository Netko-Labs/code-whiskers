import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { projectKeyTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { projectForKey } from '../src/telemetry'
import { enabledKeyMatching, keyDeletionOf, resolveProject } from '../src/tracker'
import { eventually } from './support/eventually'

const FIRST = { id: 'a', publicKey: 'a'.repeat(32), isEnabled: true }
const SECOND = { id: 'b', publicKey: 'b'.repeat(32), isEnabled: true }
const DISABLED = { id: 'c', publicKey: 'c'.repeat(32), isEnabled: false }
const KEYS = [FIRST, SECOND]

describe('enabledKeyMatching', () => {
  test('any enabled key of the project authenticates', () => {
    expect(enabledKeyMatching(KEYS, FIRST.publicKey)?.id).toBe('a')
    expect(enabledKeyMatching(KEYS, SECOND.publicKey)?.id).toBe('b')
  })

  test('a disabled, unknown or missing key does not', () => {
    expect(enabledKeyMatching([DISABLED], DISABLED.publicKey)).toBeUndefined()
    expect(enabledKeyMatching(KEYS, 'd'.repeat(32))).toBeUndefined()
    expect(enabledKeyMatching(KEYS, 'a')).toBeUndefined()
    expect(enabledKeyMatching(KEYS, undefined)).toBeUndefined()
  })

  test('a non-ASCII key of the same string length is refused, not thrown on', () => {
    expect(enabledKeyMatching(KEYS, `${'a'.repeat(31)}é`)).toBeUndefined()
  })
})

describe('keyDeletionOf', () => {
  test('a key can go while another enabled key stays', () => {
    expect(keyDeletionOf(KEYS, 'a')).toBe('allowed')
  })

  test('the last enabled key cannot go', () => {
    expect(keyDeletionOf([FIRST, DISABLED], 'a')).toBe('last-enabled')
  })

  test('a disabled key can always go, and an unknown one is missing', () => {
    expect(keyDeletionOf([FIRST, DISABLED], 'c')).toBe('allowed')
    expect(keyDeletionOf(KEYS, 'zz')).toBe('missing')
  })
})

describe('a key where data comes in', () => {
  const { app } = whiskersEnvConfig
  const { dev } = app
  const lastUseOf = async ({ publicKey }: typeof FIRST) => {
    const [key] = await db
      .select({ lastUsedAt: projectKeyTable.lastUsedAt })
      .from(projectKeyTable)
      .where(eq(projectKeyTable.publicKey, publicKey))
    return key?.lastUsedAt
  }

  // Dev self-provisions unknown projects; the refusal under test is production's.
  beforeAll(() => Object.assign(app, { dev: false }))
  afterAll(() => Object.assign(app, { dev }))
  beforeEach(async () => {
    await emptyTestDatabase(db)
    await db.insert(projectTable).values({ id: '7', name: 'web' })
    await db.insert(projectKeyTable).values(
      [...KEYS, DISABLED].map(({ id, publicKey, isEnabled }) => ({
        projectId: '7',
        label: id,
        publicKey,
        isEnabled,
      })),
    )
  })

  test.each([
    ['an SDK', (key: string) => resolveProject('7', key)],
    ['an exporter', projectForKey],
  ])('%s gets in with any that is enabled, and it is marked used', async (_, enter) => {
    for (const key of KEYS) {
      expect(await enter(key.publicKey)).toMatchObject({ id: '7' })
      await eventually(async () => expect(await lastUseOf(key)).toBeInstanceOf(Date))
    }
    expect(await enter(DISABLED.publicKey)).toBeUndefined()
    expect(await lastUseOf(DISABLED)).toBeNull()
  })

  test("another project's id does not take this project's key", async () => {
    expect(await resolveProject('8', FIRST.publicKey)).toBeUndefined()
  })
})
