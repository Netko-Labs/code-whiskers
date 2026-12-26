import {
  CLOSE_NO_ACCESS,
  CLOSE_NORMAL,
  CLOSE_SESSION_EXPIRED,
  PONG,
  SILENCE_LIMIT_MS,
} from './constants'
import type { RealtimeConnectionOptions, RealtimeSocket } from './types'
import { parseRealtimeMessage, reconnectDelayMs } from './utils'

/** Keeps one socket open, reporting how it is doing, until the returned function is called. */
export function openRealtimeConnection({
  createSocket,
  isSessionAlive,
  onState,
  onTopics,
  onReconnect,
  subscribeToOnline,
  retryDelayMs = reconnectDelayMs,
  silenceLimitMs = SILENCE_LIMIT_MS,
}: RealtimeConnectionOptions): () => void {
  let socket: RealtimeSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let silence: ReturnType<typeof setTimeout> | undefined
  let attempt = 0
  let hasBeenReady = false
  let isStopped = false

  const drop = () => {
    clearTimeout(silence)
    if (!socket) return
    socket.onmessage = null
    socket.onclose = null
    socket.close(CLOSE_NORMAL)
    socket = undefined
  }

  const retryLater = () => {
    drop()
    onState('reconnecting')
    retry = setTimeout(connect, retryDelayMs(attempt))
    attempt += 1
  }

  // The server times a socket out with the session it was opened under, even one renewed since.
  const resumeSession = async () => {
    drop()
    onState('reconnecting')
    const isAlive = await isSessionAlive().catch(() => true)
    if (isStopped) return
    if (isAlive) retryLater()
    else onState('closed')
  }

  // A connection cut by sleep or a network change can stay "open" for minutes without a close event.
  const watchSilence = () => {
    clearTimeout(silence)
    silence = setTimeout(retryLater, silenceLimitMs)
  }

  function connect() {
    retry = undefined
    const current = createSocket()
    socket = current
    watchSilence()
    current.onmessage = (event) => {
      watchSilence()
      const message = parseRealtimeMessage(event.data)
      if (message?.type === 'ready') {
        onState('connected')
        if (hasBeenReady) onReconnect()
        hasBeenReady = true
        return
      }
      // Not on `ready`: a server that greets and hangs up must still be retried ever more slowly.
      if (message) attempt = 0
      if (message?.type === 'ping') current.send(PONG)
      if (message?.type === 'invalidate') onTopics(message.topics)
    }
    current.onclose = (event) => {
      if (event.code === CLOSE_SESSION_EXPIRED || event.code === CLOSE_NO_ACCESS) {
        void resumeSession()
      } else {
        retryLater()
      }
    }
  }

  // An open socket may have survived the gap; whether it did shows in its silence.
  const unsubscribe = subscribeToOnline(() => {
    if (retry === undefined) return
    clearTimeout(retry)
    attempt = 0
    connect()
  })

  onState('connecting')
  connect()
  return () => {
    isStopped = true
    clearTimeout(retry)
    unsubscribe()
    drop()
  }
}
