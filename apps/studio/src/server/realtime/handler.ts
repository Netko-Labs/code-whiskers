import { isTrustedOrigin, realtimeCallerOf } from '@code-whiskers/studio-api'
import {
  RealtimeClientMessageSchema,
  type RealtimeServerMessage,
} from '@code-whiskers/studio-domain'
import { holdSocket, realtimeBus } from '@code-whiskers/studio-service'
import { defineWebSocketHandler } from 'nitro'
import {
  ANNOUNCE_PAUSE_MS,
  CLOSE_REFUSED,
  CLOSE_SESSION_EXPIRED,
  CLOSE_TOO_BIG,
  CLOSE_UNRESPONSIVE,
  MAX_CLIENT_MESSAGE_CHARS,
  PING_INTERVAL_MS,
  PONG_GRACE_MS,
} from './constants'
import { releasePeer, trackPeer } from './peers'
import type { RealtimeContext } from './types'
import { announcerOf, invalidationsOf } from './utils'

const lastPong = new Map<string, number>()

function isPong(text: string): boolean {
  try {
    return RealtimeClientMessageSchema.safeParse(JSON.parse(text)).success
  } catch {
    return false
  }
}

export default defineWebSocketHandler({
  // Browsers attach cookies to cross-site upgrades and sockets skip CORS, so the Origin check is
  // the only thing keeping another site from riding the session.
  async upgrade(request) {
    const origin = request.headers.get('origin')
    if (origin && !isTrustedOrigin(origin)) throw new Response('Forbidden', { status: 403 })
    return {
      context: { caller: await realtimeCallerOf(request.headers) } satisfies RealtimeContext,
    }
  },

  open(peer) {
    const { caller } = peer.context as RealtimeContext
    // A browser is never told why a handshake was refused, so it would retry one for ever. A close
    // code says it.
    if (typeof caller === 'string') return peer.close(CLOSE_REFUSED[caller], caller)
    const send = (message: RealtimeServerMessage) => peer.send(JSON.stringify(message))
    const { announce, stop } = announcerOf(
      (topics) => invalidationsOf(topics).forEach(send),
      ANNOUNCE_PAUSE_MS,
    )
    const unsubscribe = realtimeBus.subscribe(announce)
    const letGo = holdSocket({ ...caller, end: (why) => peer.close(CLOSE_REFUSED[why], why) })
    const expiry = setTimeout(
      () => peer.close(CLOSE_SESSION_EXPIRED, 'session expired'),
      Math.max(0, caller.expiresAt.getTime() - Date.now()),
    )
    lastPong.set(peer.id, Date.now())
    const keepalive = setInterval(() => {
      const silentFor = Date.now() - (lastPong.get(peer.id) ?? 0)
      if (silentFor > PING_INTERVAL_MS + PONG_GRACE_MS) peer.close(CLOSE_UNRESPONSIVE, 'no pong')
      else send({ type: 'ping' })
    }, PING_INTERVAL_MS)
    trackPeer(peer.id, {
      close: (code, reason) => peer.close(code, reason),
      release: () => {
        letGo()
        unsubscribe()
        stop()
        clearTimeout(expiry)
        clearInterval(keepalive)
        lastPong.delete(peer.id)
      },
    })
    send({ type: 'ready' })
  },

  message(peer, message) {
    const text = message.text()
    if (text.length > MAX_CLIENT_MESSAGE_CHARS) return peer.close(CLOSE_TOO_BIG, 'message too big')
    if (lastPong.has(peer.id) && isPong(text)) lastPong.set(peer.id, Date.now())
  },

  close(peer) {
    releasePeer(peer.id)
  },
})
