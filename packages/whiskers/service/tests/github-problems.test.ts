import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { githubAccessFor, githubProblems, noteDeliveries } from '../src/github-access'
import { octokitFor } from '../src/review/github'
import { isTransient } from '../src/review/retry'

const JUAN = 101
const fetched = spyOn(globalThis, 'fetch')
const githubSays = (status: number, body: object) =>
  fetched.mockImplementation((async (input: string) =>
    // Octokit's pagination parses it, and a hand-made response has none.
    Object.defineProperty(Response.json(body, { status }), 'url', {
      value: input,
    })) as unknown as typeof fetch)

const github = { ...whiskersEnvConfig.github }
beforeEach(async () => {
  Object.assign(whiskersEnvConfig.github, { webhookSecret: 'secret' })
  githubSays(200, [])
  await githubAccessFor(JUAN)
  noteDeliveries([{ deliveredAt: Date.now(), statusCode: 200 }])
})
afterEach(() => {
  Object.assign(whiskersEnvConfig.github, github)
})
afterAll(() => fetched.mockRestore())

describe('an id and a key that do not belong together', () => {
  test.each([
    [401, 'A JSON web token could not be decoded'],
    [404, 'Integration not found'],
  ])(
    'are named once GitHub turns the App away (%i), until it takes it back',
    async (status, message) => {
      expect(githubProblems().app).toBeNull()
      githubSays(status, { message })
      await expect(githubAccessFor(JUAN + status, { isFresh: true })).rejects.toThrow(message)
      expect(githubProblems().app).toContain('GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64')

      githubSays(200, [])
      await githubAccessFor(JUAN + status, { isFresh: true })
      expect(githubProblems().app).toBeNull()
    },
  )

  test('are not to blame for an outage', async () => {
    githubSays(503, { message: 'Service unavailable' })
    await expect(githubAccessFor(JUAN + 503, { isFresh: true })).rejects.toThrow()
    expect(githubProblems().app).toBeNull()
  })
})

describe('a webhook secret that is not the one of the App', () => {
  const now = Date.now() + 60_000
  const answered = (statusCode: number, minutesAgo = 0) => ({
    deliveredAt: now - minutesAgo * 60_000,
    statusCode,
  })

  test('shows in GitHub’s own list: the worker turned the newest delivery away', () => {
    noteDeliveries([answered(401), answered(200, 5)])
    expect(githubProblems().webhooks).toContain('GITHUB_WEBHOOK_SECRET')
    noteDeliveries([answered(200), answered(401, 5)])
    expect(githubProblems().webhooks).toBeNull()
  })

  test('is not what an outage looks like, nor what a worker with the old one answered', () => {
    noteDeliveries([answered(502)])
    expect(githubProblems().webhooks).toBeNull()
    noteDeliveries([answered(401, 5)], now - 60_000)
    expect(githubProblems().webhooks).toBeNull()
  })
})

test('what is not set comes before what GitHub said', () => {
  Object.assign(whiskersEnvConfig.github, { appId: '' })
  expect(githubProblems().app).toBe('set GITHUB_APP_ID on the worker')
})

test('a review that needs GitHub names the unreadable key, and does not try again', async () => {
  Object.assign(whiskersEnvConfig.github, { appPrivateKey: 'not a key' })
  const error = await octokitFor('acme', 'never-asked-about').catch((thrown: unknown) => thrown)
  expect(String(error)).toContain('GITHUB_APP_PRIVATE_KEY_B64')
  expect(isTransient(error)).toBe(false)
})

test('with nothing to sign in with, what GitHub does not show is told by what to set', async () => {
  const worker = Bun.spawn([process.execPath, `${import.meta.dir}/setup/no-credentials.ts`], {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
    },
    stdout: 'pipe',
    stderr: 'inherit',
  })
  expect(JSON.parse(await new Response(worker.stdout).text())).toEqual([
    'Anybody can read this',
    [404, 'set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64 on the worker'],
  ])
}, 20_000)
