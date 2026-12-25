import { afterAll, expect, spyOn, test } from 'bun:test'
import { withWindow } from '@/shared/open-window'
import { askStudio } from './ask-studio'

const answer = spyOn(globalThis, 'fetch')

withWindow()
afterAll(() => {
  answer.mockRestore()
})

test('what studio says of the worker is kept apart, because each has another way out', async () => {
  const health = { latencyMs: null, checkedAt: '2026-12-24T12:00:00.000Z', release: null }
  for (const status of ['refused', 'degraded', 'unreachable'] as const) {
    answer.mockResolvedValueOnce(Response.json({ ...health, status }))
    expect(await askStudio()).toBe(status)
  }
  answer.mockResolvedValueOnce(Response.json({ ...health, status: 'ok' }))
  expect(await askStudio()).toBeNull()
})

test('a studio that is silent is away, one that only refuses the question is not', async () => {
  answer.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  expect(await askStudio()).toBe('away')
  answer.mockResolvedValueOnce(new Response('', { status: 502 }))
  expect(await askStudio()).toBe('away')
  answer.mockResolvedValueOnce(new Response('', { status: 401 }))
  expect(await askStudio()).toBeNull()
})
