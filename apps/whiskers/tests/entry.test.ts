import { afterAll, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

/** Bun's maximum; studio waits 120 of them for the reviewer test. */
const MOST_SECONDS = 255

const service = { ...(await import('@code-whiskers/whiskers-service')) }
const loops = Object.keys(service).filter((name) => /^start\w+Loops?$/.test(name))
mock.module('@code-whiskers/whiskers-service', () => ({
  ...service,
  ...Object.fromEntries(loops.map((name) => [name, () => {}])),
}))
whiskersEnvConfig.app.port = 0
// A signal has to end the tests, not hand over reviews and report success.
spyOn(process, 'once').mockReturnValue(process)
const serve = spyOn(Bun, 'serve')

const { app } = await import('@code-whiskers/whiskers-api')
await import('../src/index')

afterAll(() => app.stop())

test('an answer that waits minutes for a model or for GitHub is not cut off by the server', async () => {
  expect(serve.mock.calls.map(([options]) => options.idleTimeout)).toEqual([MOST_SECONDS])
  expect((await Bun.fetch(new URL('/health', app.server?.url))).status).toBe(200)
})
