import { afterAll, afterEach, describe, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import * as constants from '../src/shared/constants'
import { fakeService, signedInAs } from './support/service'

const NO_ANSWER = 'whiskers is not answering'
const TOO_MANY = 'too many requests are waiting for whiskers'
const real = { ...constants }
const LIMITS = { GITHUB_WAITS_MS: 150, MACHINE_WAITS_MS: 300, READER_WAITS_MS: 450 }
/** For a scene of several steps: nobody may give up before its end, however slow the machine is. */
const UNHURRIED = { GITHUB_WAITS_MS: 1_200, MACHINE_WAITS_MS: 1_200 }
/** What a request with `{}` as its body weighs in line. */
const SMALL = constants.REQUEST_BYTES + 2
const ROOM = {
  machines: { underWay: 3, waitingBytes: 2 * SMALL },
  github: { underWay: 1, waitingBytes: SMALL },
}
const setWaits = (waits: Partial<typeof LIMITS> = {}) =>
  mock.module('../src/shared/constants', () => ({
    ...real,
    ...LIMITS,
    WRITER_WAITS_MS: 600,
    LINE_LIMITS: ROOM,
    ...waits,
  }))
setWaits()
await fakeService({
  auth: signedInAs(() => ({ id: 'u1' })),
  hasInstanceAccess: async () => true,
})
const { forwardSignedInToWhiskers, forwardToWhiskers } = await import('../src/shared')
const { waitingOf } = await import('../src/shared/answer-limit')

/** Takes every connection. `says` is what it answers with, and by itself it says nothing. */
let says: string | null = null
const taken: Bun.Socket[] = []
const worker = Bun.listen({
  hostname: '127.0.0.1',
  port: 0,
  socket: {
    open: (socket) => void taken.push(socket),
    data: (socket) => void (says && socket.write(says)),
  },
})
studioEnvConfig.whiskers.url = `http://127.0.0.1:${worker.port}`

const open = () => taken.filter(({ readyState }) => readyState === 1).length
const until = async (isSo: () => boolean) => {
  while (!isSo()) await Bun.sleep(5)
}

afterEach(async () => {
  for (const socket of taken.splice(0)) socket.end()
  says = null
  setWaits()
  await Bun.sleep(20)
})
afterAll(() => worker.stop(true))

const send = (path: string, init: RequestInit = {}) => {
  const request = new Request(`https://whiskers.example${path}`, { method: 'POST', ...init })
  return path.startsWith('/v1/') ? forwardSignedInToWhiskers(request) : forwardToWhiskers(request)
}

describe('a worker that takes the request and says nothing', () => {
  test.each([
    ['GitHub', '/webhooks/github', 'POST', 150],
    ['a Sentry SDK', '/api/1/envelope', 'POST', 300],
    ['an exporter', '/otlp/v1/logs', 'POST', 300],
    ['a deploy script', '/api/1/deploys', 'POST', 300],
    ['a page of the console', '/v1/reviews', 'GET', 450],
    ['somebody who deletes a project', '/v1/projects/1', 'DELETE', 600],
  ])('%s is told in time, and nothing stays open', async (_, path, method, waitMs) => {
    const init = { method, ...(method === 'POST' && { body: '{}' }) }
    expect(waitingOf(new Request(`https://whiskers.example${path}`, init)).waitMs).toBe(waitMs)
    const started = performance.now()
    const answer = await send(path, init)

    expect(performance.now() - started).toBeGreaterThan(waitMs - 20)
    expect(answer.status).toBe(503)
    expect(await answer.json()).toEqual({ error: NO_ANSWER })
    await until(() => open() === 0)
  })

  test('an answer that has begun may take longer than that', async () => {
    says = 'HTTP/1.1 200 OK\r\ncontent-length: 5\r\n\r\nslo'
    const answer = await send('/webhooks/github', { body: '{}' })
    await Bun.sleep(LIMITS.GITHUB_WAITS_MS * 2)
    taken[0]?.write('w!')
    expect(await answer.text()).toBe('slow!')
  })

  test('a reader who leaves ends their question, and an event is passed on all the same', async () => {
    const leaving = new AbortController()
    const { signal } = leaving
    const answers = [
      send('/v1/reviews', { method: 'GET', signal }),
      send('/api/1/envelope', { body: '{}', signal }),
    ]
    await until(() => open() === 2)
    leaving.abort()

    expect((await answers[0])?.status).toBe(499)
    await until(() => open() === 1)
    expect((await answers[1])?.status).toBe(503)
  })
})

test('machines wait in line and leave room for everybody else', async () => {
  setWaits(UNHURRIED)
  const [first, ...others] = Array.from({ length: 5 }, () => send('/otlp/v1/logs', { body: '{}' }))
  await until(() => taken.length === ROOM.machines.underWay)

  const refused = await send('/otlp/v1/logs', { body: '{}' })
  expect(refused.status).toBe(503)
  expect(await refused.json()).toEqual({ error: TOO_MANY })
  expect(taken).toHaveLength(ROOM.machines.underWay)

  const page = send('/v1/reviews', { method: 'GET' })
  await until(() => taken.length === ROOM.machines.underWay + 1)

  taken[0]?.end('HTTP/1.1 200 OK\r\ncontent-length: 0\r\nconnection: close\r\n\r\n')
  expect((await first)?.status).toBe(200)
  await until(() => taken.length === ROOM.machines.underWay + 2)

  const late = await Promise.all([page, ...others])
  expect(late.map(({ status }) => status)).toEqual(Array(5).fill(503))
  const next = await send('/otlp/v1/logs', { body: '{}' })
  expect(await next.json()).toEqual({ error: NO_ANSWER })
})

test('what waits is counted by what it weighs, and leaves its room behind', async () => {
  setWaits(UNHURRIED)
  const event = (body: string) => send('/api/1/envelope', { body })
  const begun = Array.from({ length: ROOM.machines.underWay }, () => event('{}'))
  await until(() => taken.length === ROOM.machines.underWay)

  const large = 'x'.repeat(SMALL)
  const waiting = event(large)
  await Bun.sleep(20)
  expect(await (await event('{}')).json()).toEqual({ error: TOO_MANY })
  await Promise.all([...begun, waiting])

  const again = Array.from({ length: ROOM.machines.underWay + 1 }, () => event('{}'))
  await until(() => open() === ROOM.machines.underWay)
  expect(await (await event(large)).json()).toEqual({ error: TOO_MANY })
  const last = await Promise.all([...again, event('{}')])
  for (const answer of last) expect(await answer.json()).toEqual({ error: NO_ANSWER })
})

test('a push is on its way however many events stand in line', async () => {
  setWaits(UNHURRIED)
  const event = () => send('/api/1/envelope', { body: '{}' })
  const push = () => send('/webhooks/github', { body: '{}' })
  const events = Array.from({ length: 5 }, event)
  await until(() => taken.length === ROOM.machines.underWay)
  expect((await event()).status).toBe(503)

  const pushes = [push(), push()]
  await until(() => taken.length === ROOM.machines.underWay + ROOM.github.underWay)
  const oneTooMany = await push()
  expect(oneTooMany.status).toBe(503)
  expect(await oneTooMany.json()).toEqual({ error: TOO_MANY })
  await Promise.all([...events, ...pushes])
})

test('the limits fit those who wait', () => {
  expect(real.GITHUB_WAITS_MS).toBeLessThan(10_000)
  expect(real.WRITER_WAITS_MS).toBeLessThan(real.SLOW_ANSWER_SECONDS * 1_000)
  expect(real.MACHINE_WAITS_MS + real.FORWARDED_BODY_MS).toBeLessThan(5 * 60_000)
  const { machines, github } = real.LINE_LIMITS
  expect(machines.underWay + github.underWay + real.MAX_LONG_BODIES).toBeLessThan(256)
  // A flood over thousands of connections waits: refused, it is back at once.
  expect(machines.waitingBytes / real.REQUEST_BYTES).toBeGreaterThan(5_000)
})
