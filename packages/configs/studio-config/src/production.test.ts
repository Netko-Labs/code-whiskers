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
  GITHUB_CLIENT_ID: 'id',
  GITHUB_CLIENT_SECRET: 'secret',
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

  test('says at boot that nobody can sign in, rather than on the first try', () => {
    expect(assertProductionEnv({ ...PRODUCTION, GITHUB_CLIENT_SECRET: '' })).toEqual([
      'nobody can sign in: set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET',
    ])
  })

  test('an address without its scheme warns: every request to it fails as an unknown host', () => {
    expect(assertProductionEnv({ ...PRODUCTION, WHISKERS_URL: 'whiskers:3002' })).toEqual([
      'WHISKERS_URL leads nowhere: it has to begin with http:// or https://',
    ])
  })

  test('a variable that is set to nothing is told by its name, like one that is not set', () => {
    const start = `const { assertProductionEnv } = await import('${import.meta.dir}'); assertProductionEnv()`
    const { exitCode, stderr } = Bun.spawnSync([process.execPath, '--no-env-file', '-e', start], {
      env: { ...PRODUCTION, BASE_URL: '', WHISKERS_URL: '' },
    })
    expect(exitCode).toBe(1)
    expect(stderr.toString()).toContain('production requires BASE_URL, WHISKERS_URL')
  })

  test('the token everyone can read in sample.env is not a secret', async () => {
    const sample = await Bun.file(`${import.meta.dir}/../../../../apps/studio/sample.env`).text()
    const sampleToken = sample.match(/^INTERNAL_TOKEN=(.+)$/m)?.[1]

    expect(() => assertProductionEnv({ ...PRODUCTION, INTERNAL_TOKEN: sampleToken })).toThrow(
      'production refuses the INTERNAL_TOKEN',
    )
  })
})
