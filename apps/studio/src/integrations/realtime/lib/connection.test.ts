import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { passTime } from '@/shared/pass-time'
import { openRealtimeConnection } from './connection'
import { CLOSE_NO_ACCESS, CLOSE_SESSION_EXPIRED } from './constants'
import type { RealtimeSocket, RealtimeState, RealtimeTopic } from './types'

class FakeSocket implements RealtimeSocket {
  onmessage: RealtimeSocket['onmessage'] = null
  onclose: RealtimeSocket['onclose'] = null
  readonly sent: string[] = []

  send(data: string) {
    this.sent.push(data)
  }

  close() {}

  receive(message: unknown) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }

  hangUp(code = 1006) {
    this.onclose?.(new CloseEvent('close', { code }))
  }
}

type Overrides = {
  isSessionAlive?: () => Promise<boolean>
  silenceLimitMs?: number
  waitMs?: number
}

function start({
  isSessionAlive = async () => true,
  silenceLimitMs = 60_000,
  waitMs = 0,
}: Overrides = {}) {
  const sockets: FakeSocket[] = []
  const states: RealtimeState[] = []
  const topics: RealtimeTopic[][] = []
  const attempts: number[] = []
  const online = new Set<() => void>()
  let reconnects = 0
  const stop = openRealtimeConnection({
    createSocket: () => {
      const socket = new FakeSocket()
      sockets.push(socket)
      return socket
    },
    isSessionAlive,
    onState: (state) => states.push(state),
    onTopics: (announced) => topics.push(announced),
    onReconnect: () => {
      reconnects += 1
    },
    subscribeToOnline: (onOnline) => {
      online.add(onOnline)
      return () => online.delete(onOnline)
    },
    retryDelayMs: (attempt) => {
      attempts.push(attempt)
      return waitMs
    },
    silenceLimitMs,
  })
  const latest = () => {
    const socket = sockets.at(-1)
    if (!socket) throw new Error('no socket was opened')
    return socket
  }
  const comeOnline = () => {
    for (const onOnline of online) onOnline()
  }
  return {
    sockets,
    states,
    topics,
    attempts,
    latest,
    stop,
    comeOnline,
    reconnects: () => reconnects,
  }
}

const settle = () => passTime(5)

beforeEach(() => {
  jest.useFakeTimers()
})
afterEach(() => {
  jest.useRealTimers()
})

describe('openRealtimeConnection', () => {
  test('is live only between the greeting and the cut, and catches up once it is back', async () => {
    const connection = start()
    expect(connection.states).toEqual(['connecting'])

    connection.latest().receive({ type: 'ready' })
    expect(connection.states.at(-1)).toBe('connected')
    expect(connection.reconnects()).toBe(0)

    connection.latest().hangUp()
    expect(connection.states.at(-1)).toBe('reconnecting')
    await settle()
    expect(connection.sockets).toHaveLength(2)
    expect(connection.states.at(-1)).toBe('reconnecting')

    connection.latest().receive({ type: 'ready' })
    expect(connection.states.at(-1)).toBe('connected')
    expect(connection.reconnects()).toBe(1)
    connection.stop()
  })

  test('an expired socket comes back when the session was renewed, and ends with it otherwise', async () => {
    const renewed = start({ isSessionAlive: async () => true })
    renewed.latest().receive({ type: 'ready' })
    renewed.latest().hangUp(CLOSE_SESSION_EXPIRED)
    await settle()
    expect(renewed.sockets).toHaveLength(2)
    renewed.stop()

    const ended = start({ isSessionAlive: async () => false })
    ended.latest().receive({ type: 'ready' })
    ended.latest().hangUp(CLOSE_SESSION_EXPIRED)
    await settle()
    expect(ended.states.at(-1)).toBe('closed')
    expect(ended.sockets).toHaveLength(1)
    ended.stop()
  })

  test('someone who lost access is not tried again and again', async () => {
    const connection = start({ isSessionAlive: async () => false })
    connection.latest().hangUp(CLOSE_NO_ACCESS)
    await settle()
    expect(connection.states.at(-1)).toBe('closed')
    expect(connection.sockets).toHaveLength(1)
    connection.stop()
  })

  test('a session that could not be checked is not taken for one that ended', async () => {
    const connection = start({ isSessionAlive: () => Promise.reject(new Error('offline')) })
    connection.latest().hangUp(CLOSE_SESSION_EXPIRED)
    await settle()
    expect(connection.sockets).toHaveLength(2)
    connection.stop()
  })

  test('a socket that went silent without closing is replaced', async () => {
    const connection = start({ silenceLimitMs: 20 })
    connection.latest().receive({ type: 'ready' })
    await passTime(10)
    connection.latest().receive({ type: 'ping' })
    await passTime(19)
    expect(connection.states.at(-1)).toBe('connected')
    await passTime(1)
    expect(connection.states.at(-1)).toBe('reconnecting')
    await settle()
    expect(connection.sockets).toHaveLength(2)
    connection.stop()
  })

  test('a server that greets and hangs up is retried ever more slowly', async () => {
    const connection = start()
    for (let round = 0; round < 3; round += 1) {
      connection.latest().receive({ type: 'ready' })
      connection.latest().hangUp()
      await settle()
    }
    expect(connection.attempts).toEqual([0, 1, 2])

    connection.latest().receive({ type: 'ready' })
    connection.latest().receive({ type: 'invalidate', topics: ['logs'] })
    connection.latest().hangUp()
    expect(connection.attempts).toEqual([0, 1, 2, 0])
    expect(connection.topics).toEqual([['logs']])
    connection.stop()
  })

  test('a network that is back ends the wait for the next try, and the waits start over', async () => {
    const connection = start({ waitMs: 30_000 })
    connection.latest().receive({ type: 'ready' })
    connection.latest().hangUp()
    await passTime(30_000)
    connection.latest().hangUp()
    expect(connection.attempts).toEqual([0, 1])
    expect(connection.sockets).toHaveLength(2)

    connection.comeOnline()
    expect(connection.sockets).toHaveLength(3)
    connection.latest().hangUp()
    expect(connection.attempts).toEqual([0, 1, 0])
    connection.comeOnline()
    connection.latest().receive({ type: 'ready' })
    expect(connection.states.at(-1)).toBe('connected')
    await passTime(30_000)
    expect(connection.sockets).toHaveLength(4)
    connection.stop()
  })

  test('a connection that lived through the gap is kept, and one that was ended stays so', async () => {
    const connection = start()
    connection.latest().hangUp()
    await settle()
    connection.latest().receive({ type: 'ready' })
    connection.comeOnline()
    expect(connection.sockets).toHaveLength(2)
    expect(connection.states.at(-1)).toBe('connected')

    connection.latest().hangUp()
    connection.stop()
    connection.comeOnline()
    expect(connection.sockets).toHaveLength(2)
  })

  test('nothing is retried or reported once it is stopped', async () => {
    const connection = start()
    const socket = connection.latest()
    socket.hangUp()
    connection.stop()
    const reported = connection.states.length
    await settle()
    socket.receive({ type: 'ready' })
    expect(connection.sockets).toHaveLength(1)
    expect(connection.states).toHaveLength(reported)
  })
})
