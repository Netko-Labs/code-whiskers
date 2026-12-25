import { describe, expect, test } from 'bun:test'
import { generateKeyPairSync } from 'node:crypto'
import { githubAppProblem, githubConfigFrom, githubProblemsOf } from './github'
import { assertProductionEnv } from './production'

const keyFile = generateKeyPairSync('rsa', { modulusLength: 2048 })
  .privateKey.export({ type: 'pkcs1', format: 'pem' })
  .toString()

const GITHUB = {
  GITHUB_WEBHOOK_SECRET: 'the-secret-itself',
  GITHUB_APP_ID: '4711',
  GITHUB_APP_PRIVATE_KEY_B64: btoa(keyFile),
}
const without = (...names: (keyof typeof GITHUB)[]) =>
  githubConfigFrom({ ...GITHUB, ...Object.fromEntries(names.map((name) => [name, ''])) })

describe('what keeps the worker and GitHub apart', () => {
  test('is nothing once the App’s id, its key and the webhook secret are set', () => {
    expect(githubProblemsOf(without(), false)).toEqual({ app: null, webhooks: null })
  })

  test('is told by the name of each variable that is not set', () => {
    const set = (names: string) => `set ${names} on the worker`
    expect(githubAppProblem(without('GITHUB_APP_ID'))).toBe(set('GITHUB_APP_ID'))
    expect(githubAppProblem(without('GITHUB_APP_ID', 'GITHUB_APP_PRIVATE_KEY_B64'))).toBe(
      set('GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64'),
    )
    expect(githubProblemsOf(without('GITHUB_WEBHOOK_SECRET'), false).webhooks).toBe(
      set('GITHUB_WEBHOOK_SECRET'),
    )
  })

  test.each([
    ['the .pem file as it is', keyFile],
    ['base64 of half the file', btoa(keyFile.slice(0, 200))],
    ['base64 of something else', btoa('not a key')],
  ])('is a key nothing can sign with: %s', (_, pasted) => {
    const problem = githubAppProblem(
      githubConfigFrom({ ...GITHUB, GITHUB_APP_PRIVATE_KEY_B64: pasted }),
    )
    expect(problem).toContain('GITHUB_APP_PRIVATE_KEY_B64')
    expect(problem).toContain('base64')
    expect(problem).not.toContain(pasted)
  })

  test('is not a key whose line breaks an env file escaped: octokit reads that one too', () => {
    const escaped = btoa(keyFile.replaceAll('\n', '\\n'))
    const github = githubConfigFrom({ ...GITHUB, GITHUB_APP_PRIVATE_KEY_B64: escaped })
    expect(githubAppProblem(github)).toBeNull()
    expect(github.appPrivateKey).toBe(keyFile)
  })

  test('is not the App while a personal token does the reading and reviewing', () => {
    const github = githubConfigFrom({ GITHUB_TOKEN: 'ghp_x', GITHUB_WEBHOOK_SECRET: 's' })
    expect(githubProblemsOf(github, false).app).toBeNull()
    expect(githubAppProblem(github)).toContain('GITHUB_APP_ID')
  })

  test('is the App’s key beside a token too: once an App is set, the token is not used', () => {
    const github = githubConfigFrom({
      ...GITHUB,
      GITHUB_TOKEN: 'ghp_x',
      GITHUB_APP_PRIVATE_KEY_B64: btoa('not a key'),
    })
    expect(githubProblemsOf(github, false).app).toContain('GITHUB_APP_PRIVATE_KEY_B64')
  })

  test('is not the secret in development, where unsigned webhooks pass', () => {
    expect(githubProblemsOf(without('GITHUB_WEBHOOK_SECRET'), true).webhooks).toBeNull()
  })
})

test('the bot goes by its usual name while no other is given, a blank one included', () => {
  const nameOf = (handle?: string) => githubConfigFrom({ GITHUB_BOT_HANDLE: handle }).botHandle
  expect([undefined, '', '  '].map(nameOf)).toEqual(Array(3).fill('code-whiskers'))
  expect(nameOf(' acme-cat ')).toBe('acme-cat')
})

test('the worker says at boot what the console will say', () => {
  const production = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgres://x',
    WEB_BASE_URL: 'https://x',
    INTERNAL_TOKEN: 't',
  } as const
  expect(assertProductionEnv({ ...production, ...GITHUB })).toEqual([])
  expect(assertProductionEnv(production)).toEqual([
    'every webhook from GitHub is refused: set GITHUB_WEBHOOK_SECRET on the worker',
    'no pull request can be reviewed: set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64 on the worker',
  ])
})
