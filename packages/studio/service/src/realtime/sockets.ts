import { createLogger } from '@code-whiskers/logger'
import { getStoredSessions, whoHasInstanceAccess } from '../queries'
import { repeat } from '../shared'
import { realtimeBus } from './bus'
import { SOCKET_RECHECK_MS } from './constants'
import type { OpenSocket } from './types'

const logger = createLogger('studio-realtime')

// One set across dev's separate module graphs, like the bus.
const SOCKETS_KEY = Symbol.for('code-whiskers.realtime-sockets')
const registry = globalThis as typeof globalThis & { [SOCKETS_KEY]?: Set<OpenSocket> }
const sockets: Set<OpenSocket> = registry[SOCKETS_KEY] ?? new Set()
registry[SOCKETS_KEY] = sockets

/** Keeps a socket among those that end with what let them in. Returns what lets go of it. */
export function holdSocket(socket: OpenSocket): () => void {
  sockets.add(socket)
  return () => sockets.delete(socket)
}

export function endSocketsOf(sessionId: string): void {
  for (const socket of sockets) if (socket.sessionId === sessionId) socket.end('signed-out')
}

/**
 * One question for every open socket: is its session still stored, and does its person still have a
 * way in. It throws while the database is away, and ends nobody for that.
 */
export async function recheckSockets(): Promise<void> {
  const open = [...sockets]
  if (open.length === 0) return
  const [stored, members] = await Promise.all([
    getStoredSessions(open.map(({ sessionId }) => sessionId)),
    whoHasInstanceAccess(open.map(({ userId }) => userId)),
  ])
  for (const socket of open) {
    if (!stored.has(socket.sessionId)) socket.end('signed-out')
    else if (!members.has(socket.userId)) socket.end('no-access')
  }
}

/**
 * Whoever changes who belongs where announces `repositories`, so a lost way in is noticed at once;
 * what nobody announced, with the next round. Returns what stops both.
 */
export function startSocketRecheck(everyMs = SOCKET_RECHECK_MS): () => void {
  const unsubscribe = realtimeBus.subscribe((topics) => {
    if (!topics.includes('repositories')) return
    recheckSockets().catch((error) => logger.warn({ err: error }, 'open sockets not rechecked'))
  })
  const stop = repeat('open-sockets', recheckSockets, { firstAfterMs: everyMs, everyMs })
  return () => {
    unsubscribe()
    stop()
  }
}
