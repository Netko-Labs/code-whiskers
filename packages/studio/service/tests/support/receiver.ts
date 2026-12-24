import { spyOn } from 'bun:test'
import type { Answer, Received, Receiver } from './types'

/** TEST-NET-3: a public address that belongs to nobody, so the address guard lets it through. */
const HOST = '203.0.113.10'
export const hookUrl = (path: string) => `https://${HOST}/${path}`

/**
 * A webhook service on this machine. Studio refuses to send to a local address, so what it sends
 * to `hookUrl` is brought here; anything else a test tries to reach fails.
 */
export function startReceiver(): Receiver {
  const received: Received[] = []
  let answers: Answer[] = []
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
      received.push({
        path: new URL(request.url).pathname,
        body: (await request.json()) as Record<string, unknown>,
      })
      return (await answers.shift()?.()) ?? new Response('ok')
    },
  })
  const rerouted = spyOn(globalThis, 'fetch').mockImplementation((async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const url = new URL(input instanceof Request ? input.url : input)
    if (url.hostname !== HOST) throw new Error(`a test tried to reach ${url.host}`)
    // Not `globalThis.fetch`: another test file may have left its own spy there.
    return await Bun.fetch(new URL(url.pathname, server.url), init)
  }) as typeof fetch)
  return {
    received,
    answerWith: (...next) => {
      answers = next
    },
    stop: async () => {
      rerouted.mockRestore()
      await server.stop(true)
    },
  }
}
