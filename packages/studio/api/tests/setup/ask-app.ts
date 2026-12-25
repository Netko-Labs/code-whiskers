// Run by request-log.test.ts as a process of its own: only in production is the log JSON.
import { app, withBodyLimit } from '../../src'
import type { Asked } from './types'

const requests: Asked[] = await Bun.stdin.json()
for (const { path, ...init } of requests) {
  const request = new Request(`https://studio.test/api${path}`, init)
  await withBodyLimit(request, (readable) => app.handle(readable))
}
process.exit()
