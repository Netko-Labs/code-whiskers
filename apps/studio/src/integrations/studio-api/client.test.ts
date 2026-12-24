import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test'
import { z } from 'zod'
import { fetchStudio } from './client'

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
  return fetchStudio('/memory', z.unknown(), 'POST', {}).then(
    () => 'it was accepted',
    (error: Error) => error.message,
  )
}

test('a refusal keeps the sentence the route gave, whatever its status', async () => {
  const internal = 'That webhook host points inside the network'
  expect(await refusedWith(422, internal)).toBe(internal)
  const gone = 'it is gone, or you have no access to it'
  for (const status of [403, 404, 409]) {
    expect(await refusedWith(status, JSON.stringify({ message: gone }))).toBe(gone)
  }
})

test('one that only names its status, or a proxy that answers, gets a sentence', async () => {
  expect(await refusedWith(403, 'Forbidden')).toBe('You do not have access to that')
  const unknownRoute = '{"type":"not-found","status":404,"title":"Not Found"}'
  for (const body of ['Not found', '404 page not found', unknownRoute, '']) {
    expect(await refusedWith(404, body)).toBe('That no longer exists')
  }
})

test('one without a sentence shows neither a status nor a page of markup', async () => {
  const invalid = '{"type":"validation","title":"Validation Error","status":422}'
  expect(await refusedWith(422, invalid)).toBe('The server refused it')
  expect(await refusedWith(413, '<html><h1>413</h1></html>')).toBe('The server refused it')
  expect(await refusedWith(502, '<html><h1>502</h1></html>')).toBe('The server did not answer')
})
