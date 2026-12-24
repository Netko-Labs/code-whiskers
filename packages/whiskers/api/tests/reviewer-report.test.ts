import { afterAll, describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { LimitsReportSchema, ReviewerOriginsSchema } from '@code-whiskers/whiskers-domain'

const SECRET = 'sk-ant-never-in-an-answer'
let model = 'claude-from-the-console'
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

const before = { ...whiskersEnvConfig.app }
afterAll(() => {
  Object.assign(whiskersEnvConfig.app, before)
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
  test('says where each value comes from and which limits hold, never a key', async () => {
    const text = await (await report()).text()
    expect(text).not.toContain(SECRET)
    const body = JSON.parse(text)
    expect(ReviewerOriginsSchema.parse(body.origins)).toMatchObject({
      provider: { value: 'claude', source: 'console' },
      model: { value: 'claude-from-the-console', source: 'console' },
    })
    expect(LimitsReportSchema.parse(body.limits)).toMatchObject({
      maxConcurrentReviews: { value: 5, source: 'console' },
      errorRetentionDays: { value: whiskersEnvConfig.telemetry.errorEventRetentionDays },
    })
  })

  test('says what was saved in the console a moment ago', async () => {
    model = 'claude-saved-before'
    expect((await (await report()).json()).origins.model.value).toBe('claude-saved-before')
    model = 'claude-saved-just-now'
    expect((await (await report()).json()).origins.model.value).toBe('claude-saved-just-now')
  })
})
