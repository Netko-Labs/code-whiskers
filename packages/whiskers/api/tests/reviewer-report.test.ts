import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  GithubProblemsSchema,
  LimitsReportSchema,
  ReviewerOriginsSchema,
} from '@code-whiskers/whiskers-domain'

const SECRET = 'sk-ant-never-in-an-answer'
let model: string
const server = Bun.serve({
  port: 0,
  fetch: () =>
    Response.json({
      settings: { provider: 'claude', model },
      credentials: { ANTHROPIC_API_KEY: SECRET },
      limits: { maxConcurrentReviews: 5, errorRetentionDays: null, telemetryRetentionDays: null },
    }),
})
const { reviewerRoutes } = await import('../src/routes/internal/reviewer')

const before = { app: { ...whiskersEnvConfig.app }, github: { ...whiskersEnvConfig.github } }
beforeEach(() => {
  model = 'claude-from-the-console'
})
afterAll(() => {
  Object.assign(whiskersEnvConfig.app, before.app)
  Object.assign(whiskersEnvConfig.github, before.github)
  server.stop(true)
})

const report = () => {
  Object.assign(whiskersEnvConfig.app, {
    internalToken: 'internal-test-token',
    webBaseUrl: server.url.origin,
  })
  return reviewerRoutes.handle(
    new Request('http://whiskers.test/internal/reviewer', {
      headers: { authorization: 'Bearer internal-test-token' },
    }),
  )
}

describe('GET /internal/reviewer', () => {
  test('says where each value comes from, which limits hold and what GitHub lacks, never a key', async () => {
    Object.assign(whiskersEnvConfig.github, { appId: '', appPrivateKey: '', token: '' })
    const text = await (await report()).text()
    expect(text).not.toContain(SECRET)
    const body = JSON.parse(text)
    expect(ReviewerOriginsSchema.parse(body.origins)).toMatchObject({
      provider: { value: 'claude', source: 'console' },
      model: { value: 'claude-from-the-console', source: 'console' },
    })
    expect(GithubProblemsSchema.parse(body.github)).toMatchObject({
      app: 'set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64 on the worker',
    })
    expect(LimitsReportSchema.parse(body.limits)).toMatchObject({
      maxConcurrentReviews: { value: 5, source: 'console' },
      errorRetentionDays: { value: whiskersEnvConfig.telemetry.errorEventRetentionDays },
    })
  })

  test('says what people call the bot by', async () => {
    whiskersEnvConfig.github.botHandle = 'acme-cat'
    expect((await (await report()).json()).botHandle).toBe('acme-cat')
  })

  test('says what was saved in the console a moment ago', async () => {
    model = 'claude-saved-before'
    expect((await (await report()).json()).origins.model.value).toBe('claude-saved-before')
    model = 'claude-saved-just-now'
    expect((await (await report()).json()).origins.model.value).toBe('claude-saved-just-now')
  })
})
