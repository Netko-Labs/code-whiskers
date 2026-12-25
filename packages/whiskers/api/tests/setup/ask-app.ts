// Run by request-log.test.ts as a process of its own: only in production is the log JSON.
import { app } from '../../src/app'
import type { Asked } from './types'

const requests: Asked[] = await Bun.stdin.json()
for (const { path, ...init } of requests) {
  const answer = await app.handle(new Request(`http://whiskers.test${path}`, init))
  console.error(await answer.text())
}
process.exit()
