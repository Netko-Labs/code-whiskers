import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test'
import { z } from 'zod'
import { fetchWhiskers, postWhiskers } from './client'

const answer = spyOn(globalThis, 'fetch')

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
afterAll(() => {
  answer.mockRestore()
  Reflect.deleteProperty(globalThis, 'window')
})

async function refusedWith(status: number, body: string): Promise<string> {
  answer.mockResolvedValueOnce(new Response(body, { status }))
  return postWhiskers('/projects', {}, z.unknown()).then(
    () => 'it was accepted',
    (error: Error) => error.message,
  )
}

test('a refusal keeps the sentence whiskers gave', async () => {
  expect(await refusedWith(404, '{"error":"no such key"}')).toBe('no such key')
})

test('one without a sentence never shows the route or the status', async () => {
  const invalid = '{"type":"validation","title":"Validation Error","status":422}'
  expect(await refusedWith(422, invalid)).toBe('the server refused it')
  expect(await refusedWith(502, 'Bad gateway')).toBe('the server did not answer')
})

test('a read that failed keeps the reason too, for whoever runs the instance', async () => {
  const reason = 'whiskers refused the console: INTERNAL_TOKEN has to be the same in both apps'
  answer.mockResolvedValueOnce(Response.json({ error: reason }, { status: 502 }))
  await expect(fetchWhiskers('/issues', z.unknown())).rejects.toThrow(reason)
})
