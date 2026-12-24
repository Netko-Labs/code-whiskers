import { describe, expect, test } from 'bun:test'
import { assertProductionEnv } from './production'

const PRODUCTION = {
  NODE_ENV: 'production',
  BASE_URL: 'https://x',
  DATABASE_URL: 'postgres://x',
  AUTH_SECRET: '0123456789abcdefghijklmnopqrstuv',
  ENCRYPTION_KEY: 'k',
  WHISKERS_URL: 'http://x',
  INTERNAL_TOKEN: 't',
} as const

describe('assertProductionEnv', () => {
  test('names everything that is missing at once', () => {
    expect(() =>
      assertProductionEnv({ ...PRODUCTION, AUTH_SECRET: '', INTERNAL_TOKEN: undefined }),
    ).toThrow('AUTH_SECRET, INTERNAL_TOKEN')
  })

  test('a weak AUTH_SECRET warns, and never stops a server that already runs with it', () => {
    expect(assertProductionEnv(PRODUCTION)).toEqual([])
    expect(assertProductionEnv({ ...PRODUCTION, AUTH_SECRET: 'x'.repeat(40) })).toHaveLength(1)
  })

  test('the token everyone can read in sample.env is not a secret', async () => {
    const sample = await Bun.file(`${import.meta.dir}/../../../../apps/studio/sample.env`).text()
    const InternalToken = sample.match(/^INTERNAL_TOKEN=(.+)$/m)?.[1]

    expect(() => assertProductionEnv({ ...PRODUCTION, INTERNAL_TOKEN: InternalToken })).toThrow(
      'INTERNAL_TOKEN',
    )
    expect(assertProductionEnv({ INTERNAL_TOKEN: InternalToken })).toEqual([])
  })
})
