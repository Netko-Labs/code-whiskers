import { afterAll, beforeEach } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

/** Takes nothing it is told, for good: what is told to one that is away comes again later. */
const nobody = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch: () => new Response('NOT_FOUND', { status: 404 }),
})
nobody.unref()

/**
 * Whiskers can be asked while this file's tests run, and no longer: what another file decides about
 * a finding would be told to a worker nobody plays, and once more seconds later, in anybody's test.
 */
export function connectWhiskers(): void {
  const { internalToken, url } = studioEnvConfig.whiskers
  beforeEach(() => {
    Object.assign(studioEnvConfig.whiskers, {
      internalToken: 'internal-test-token',
      url: nobody.url.origin,
    })
  })
  afterAll(() => {
    Object.assign(studioEnvConfig.whiskers, { internalToken, url })
  })
}
