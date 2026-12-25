import { afterAll, expect, spyOn, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { isNoAnswer } from '@/integrations/observability'
import { withWindow } from '@/shared/open-window'
import { workerPulseQuery } from './instance'

const answer = spyOn(globalThis, 'fetch')

withWindow()
afterAll(() => {
  answer.mockRestore()
})

/** What a page hears that asks whether the worker is there, while studio itself answers. */
async function heardWhile(status: string): Promise<unknown> {
  const health = { status, latencyMs: null, checkedAt: new Date(), release: null }
  answer.mockResolvedValueOnce(Response.json(health))
  return new QueryClient().fetchQuery(workerPulseQuery()).catch((error: unknown) => error)
}

test('a worker that hangs, lost its database or refuses studio gives no answer', async () => {
  expect(await heardWhile('ok')).toBe('ok')
  for (const status of ['unreachable', 'degraded', 'refused']) {
    expect(isNoAnswer(await heardWhile(status))).toBe(true)
  }
})
