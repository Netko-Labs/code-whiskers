import { afterAll, describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { LimitsReportSchema, ReviewerOriginsSchema } from '@code-whiskers/whiskers-domain'

const SECRET = 'sk-ant-never-in-an-answer'
const server = Bun.serve({
  port: 0,
  fetch: () =>
    Response.json({
      settings: { provider: 'claude', model: 'claude-from-the-console' },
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

describe('GET /internal/reviewer', () => {
  test('says where each value comes from and which limits hold, never a key', async () => {
    Object.assign(whiskersEnvConfig.app, {
      internalToken: 'internal-test-token',
      webBaseUrl: server.url.origin,
    })
    const response = await reviewerRoutes.handle(
      new Request('http://whiskers.test/internal/reviewer', {
        headers: { authorization: 'Bearer internal-test-token' },
      }),
    )
    const text = await response.text()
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
})
