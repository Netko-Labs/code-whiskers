import { describe, expect, mock, test } from 'bun:test'
import { withBodyLimit } from '../src/shared'

const LIMIT = 1024 * 1024
const TOO_LARGE = { error: 'body over 1 MiB' }

const post = (path: string, body: BodyInit, headers: Record<string, string> = {}) =>
  new Request(`https://studio.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  })
const declared = (path: string, size: number) =>
  post(path, '{}', { 'content-length': String(size) })
const streamed = (path: string, text: string) => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text))
      controller.close()
    },
  })
  return post(path, body)
}

function reader() {
  const read = mock(async (request: Request) => Response.json({ read: await request.text() }))
  return { read, answerTo: (request: Request) => withBodyLimit(request, read) }
}

describe('withBodyLimit', () => {
  test('hands on the very request that came, up to the limit', async () => {
    const { read, answerTo } = reader()
    const request = declared('/api/triage', LIMIT)
    expect((await answerTo(request)).status).toBe(200)
    expect(read.mock.calls[0]?.[0]).toBe(request)
  })

  test('refuses a larger one before anything reads it', async () => {
    const { read, answerTo } = reader()
    const answer = await answerTo(declared('/api/auth/sign-in/social', LIMIT + 1))
    expect(answer.status).toBe(413)
    expect(await answer.json()).toEqual(TOO_LARGE)
    expect(read).not.toHaveBeenCalled()
  })

  test('counts a body that comes without its length', async () => {
    const { read, answerTo } = reader()
    const answer = await answerTo(streamed('/api/triage', '{"a":1}'))
    expect(await answer.json()).toEqual({ read: '{"a":1}' })
    expect(read.mock.calls[0]?.[0].headers.get('content-type')).toBe('application/json')

    expect((await answerTo(streamed('/api/7/deploys', 'x'.repeat(LIMIT + 1)))).status).toBe(413)
    expect(read).toHaveBeenCalledTimes(1)
  })

  test.each(['/api/mcp', '/api/7/envelope/', '/api/7/store'])(
    '%s bounds its own body and gets every request untouched',
    async (path) => {
      const { read, answerTo } = reader()
      const requests = [declared(path, LIMIT + 1), streamed(path, '{}')]
      for (const request of requests) {
        expect((await answerTo(request)).status).toBe(200)
        expect(read.mock.lastCall?.[0]).toBe(request)
      }
    },
  )

  test('a request without a body is none of its business', async () => {
    const { read, answerTo } = reader()
    const request = new Request('https://studio.test/api/orgs')
    expect((await answerTo(request)).status).toBe(200)
    expect(read.mock.calls[0]?.[0]).toBe(request)
  })
})
