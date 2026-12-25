import { expect, mock, spyOn, test } from 'bun:test'
import * as path from 'node:path'

const NITRO = path.dirname(Bun.resolveSync('nitro/package.json', import.meta.dir))
const LARGEST_WEBHOOK = 25 * 1024 * 1024

const standIn = (file: string, exports: Record<string, unknown>) =>
  mock.module(path.join(NITRO, 'dist/runtime', file), () => exports)

// Needs patches/nitro, which `bun install` applies: Nitro has no setting for the size of a body.
test('the built server takes a body as large as a webhook can be, and none larger', async () => {
  standIn('virtual/tracing.mjs', { tracingSrvxPlugins: [] })
  // It would go on catching errors for the tests that run after this one.
  standIn('internal/error/hooks.mjs', { trapUnhandledErrors() {} })
  const serve = spyOn(Bun, 'serve')
  process.env.NITRO_PORT = '0'
  await import(path.join(NITRO, 'dist/presets/bun/runtime/bun.mjs'))
  delete process.env.NITRO_PORT
  const [started] = serve.mock.results
  serve.mockRestore()
  if (started?.type !== 'return') throw new Error('nitro started no server')
  const server = started.value

  const answerTo = async (size: number) =>
    (await fetch(server.url, { method: 'POST', body: new Uint8Array(size) })).status

  expect(await answerTo(LARGEST_WEBHOOK)).toBe(404)
  expect(await answerTo(LARGEST_WEBHOOK + 1)).toBe(413)

  await server.stop(true)
})
