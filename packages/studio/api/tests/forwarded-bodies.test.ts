import { afterAll, afterEach, expect, setSystemTime, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  FORWARDED_BODY_MS,
  MAX_BODY_BYTES,
  MAX_LONG_BODIES,
  MAX_SERVED_BYTES,
} from '../src/shared/constants'
import { fakeService } from './support/service'

type Sending = ReadableStreamDefaultController<Uint8Array>

const PIECE = Buffer.alloc(64 * 1024, crypto.getRandomValues(new Uint8Array(100)))
const LONG = MAX_BODY_BYTES + 1

let held = Promise.withResolvers<void>()
let holding = 0

/** Refuses whom it does not know unread, and gives anybody else back what they sent, once it is there. */
const whiskers = Bun.serve({
  port: 0,
  async fetch(request) {
    if (!request.headers.has('x-hub-signature-256')) return new Response(null, { status: 401 })
    if (request.url.endsWith('/held')) {
      holding += 1
      await held.promise
    }
    const length = request.headers.get('content-length') ?? 'unknown'
    return new Response(await request.arrayBuffer(), { headers: { 'x-length': length } })
  },
})
await fakeService({})
studioEnvConfig.whiskers.url = `http://localhost:${whiskers.port}`
const { forwardToWhiskers } = await import('../src/shared/whiskers-proxy')
afterAll(() => whiskers.stop(true))
afterEach(() => setSystemTime())

/** Bun keeps the length of a stream it made itself, so a body that arrives is made by hand. */
function arriving(size: number, { atEnd = (body: Sending) => body.close(), pauseMs = 0 } = {}) {
  let left = size
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      await Bun.sleep(0)
      if (pauseMs) setSystemTime(Date.now() + pauseMs)
      if (left > 0) controller.enqueue(PIECE.subarray(0, left))
      else atEnd(controller)
      left -= PIECE.length
    },
  })
}

/** `says`: the length it announces, none when that has no end. */
function forward(
  size: number,
  { path = 'github', isKnown = true, isGoing = false, pauseMs = 0, says = size } = {},
) {
  const sender = new AbortController()
  const goAway = (body: Sending) => {
    sender.abort(new DOMException('The connection was closed.', 'AbortError'))
    body.error(sender.signal.reason)
  }
  return forwardToWhiskers(
    new Request(`https://whiskers.netko.dev/webhooks/${path}`, {
      method: 'POST',
      body: arriving(size, { pauseMs, ...(isGoing && { atEnd: goAway }) }),
      headers: {
        ...(isKnown && { 'x-hub-signature-256': 'sha256=0' }),
        ...(Number.isFinite(says) && { 'content-length': `${says}` }),
      },
      signal: sender.signal,
    }),
  )
}

const bytesOf = (size: number) =>
  Buffer.concat(Array(Math.ceil(size / PIECE.length)).fill(PIECE)).subarray(0, size)

test.each([
  ['a short body is handed over in one, with its length', 100, '100'],
  ['so is one of exactly 1 MiB', MAX_BODY_BYTES, `${MAX_BODY_BYTES}`],
  ['a longer one is passed on while it arrives', LONG, 'unknown'],
  ['also a much longer one', 5 * LONG, 'unknown'],
])('%s, and byte for byte', async (_, size, length) => {
  const response = await forward(size)
  expect(response.headers.get('x-length')).toBe(length)
  expect(bytesOf(size).equals(Buffer.from(await response.arrayBuffer()))).toBe(true)
})

test('a stranger hears the refusal while a body without an end still arrives', async () => {
  expect((await forward(Number.POSITIVE_INFINITY, { isKnown: false })).status).toBe(401)
})

test('a sender who goes away is no worker that is away, and gives its place back', async () => {
  expect((await forward(100, { isGoing: true })).status).toBe(499)
  for (let sent = 0; sent <= MAX_LONG_BODIES; sent += 1) {
    expect((await forward(LONG, { isGoing: true })).status).toBe(499)
  }
})

test('whoever has not sent it all after four minutes hears so, and gives the place back', async () => {
  const dripping = { pauseMs: FORWARDED_BODY_MS / (LONG / PIECE.length + 4) }
  expect((await forward(LONG, dripping)).status).toBe(200)
  for (let sent = 0; sent <= MAX_LONG_BODIES; sent += 1) {
    const answer = await forward(Number.POSITIVE_INFINITY, dripping)
    expect(answer.status).toBe(408)
    expect(await answer.json()).toEqual({ error: 'the body took longer than 4 minutes' })
  }
  expect((await forward(LONG, { pauseMs: FORWARDED_BODY_MS / 2 })).status).toBe(408)
})

test.each([
  ['a body over the limit of our own server', 3 * MAX_BODY_BYTES, 413],
  ['a sender who hangs up', LONG, 499],
])('%s is no worker that is away', async (_, size, status) => {
  const answered = Promise.withResolvers<number>()
  const studio = Bun.serve({
    port: 0,
    maxRequestBodySize: 2 * MAX_BODY_BYTES,
    async fetch(request) {
      const answer = await forwardToWhiskers(request)
      answered.resolve(answer.status)
      return answer
    },
  })
  const hangUp = new AbortController()
  await fetch(`http://localhost:${studio.port}/webhooks/github`, {
    method: 'POST',
    body: arriving(size, { atEnd: () => hangUp.abort() }),
    headers: { 'x-hub-signature-256': 'sha256=0' },
    signal: hangUp.signal,
  }).catch(() => null)
  expect(await answered.promise).toBe(status)
  await studio.stop(true)
})

test.each([
  ['32 long ones', 32, LONG],
  ['of the longest only what weighs 256 MiB', 10, MAX_SERVED_BYTES],
  ['as few of those that do not say how long they are', 10, Number.POSITIVE_INFINITY],
])('%s at once and no more, while a short one still gets through', async (_, most, says) => {
  held = Promise.withResolvers()
  holding = 0
  const long = Array.from({ length: most }, () => forward(LONG, { path: 'held', says }))
  while (holding < most) await Bun.sleep(5)
  const refused = await forward(LONG, { says })
  expect(refused.status).toBe(503)
  expect(await refused.json()).toEqual({ error: 'too many bodies over 1 MiB at once' })
  expect((await forward(100)).status).toBe(200)
  held.resolve()
  await Promise.all(long.map(async (answer) => (await answer).arrayBuffer()))
  expect((await forward(LONG, { says })).status).toBe(200)
})
