import { expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { forwardToWhiskers } from '../src/shared/whiskers-proxy'

test('a worker that is away is a 503: exporters send that batch again', async () => {
  const gone = Bun.serve({ port: 0, fetch: () => new Response() })
  await gone.stop(true)
  // Bun runs every test file in one process, on the same config.
  const { url } = studioEnvConfig.whiskers
  studioEnvConfig.whiskers.url = `http://localhost:${gone.port}`
  try {
    const response = await forwardToWhiskers(
      new Request('https://whiskers.netko.dev/otlp/v1/logs', { method: 'POST', body: '{}' }),
    )
    expect(response.status).toBe(503)
    expect(response.headers.has('retry-after')).toBe(false)
    expect(await response.json()).toEqual({ error: 'whiskers is not answering' })
  } finally {
    studioEnvConfig.whiskers.url = url
  }
})
