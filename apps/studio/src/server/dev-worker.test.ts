import { expect, mock, test } from 'bun:test'
import * as path from 'node:path'

const DEV_WORKER = 'dist/runtime/internal/vite/dev-worker.mjs'

// Needs patches/nitro: Bun gives a request ten seconds, the first page of a cold start can take more
test('the dev server waits for a page however long it takes', async () => {
  const nitro = path.dirname(Bun.resolveSync('nitro/package.json', import.meta.dir))
  const worker: { fetch(request: Request): Promise<Response> } = await import(
    path.join(nitro, DEV_WORKER)
  )
  const timeout = mock()
  const request = Object.assign(new Request('http://localhost/'), {
    runtime: { bun: { server: { timeout } } },
  })

  await worker.fetch(request)

  expect(timeout).toHaveBeenCalledWith(request, 0)
})
