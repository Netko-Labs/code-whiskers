import type { QueryKey } from '@tanstack/react-query'
import type { z } from 'zod'
import type { realtimeMessageSchema } from './schemas'

export type RealtimeMessage = z.infer<typeof realtimeMessageSchema>
export type RealtimeTopic = Extract<RealtimeMessage, { type: 'invalidate' }>['topics'][number]

/**
 * connecting: the first attempt of this visit · reconnecting: it was cut or refused and is being
 * retried · closed: the session ended, so nothing will retry it.
 */
export type RealtimeState = 'connecting' | 'connected' | 'reconnecting' | 'closed'

/** The part of `WebSocket` the connection uses. */
export type RealtimeSocket = {
  onmessage: ((event: MessageEvent) => void) | null
  onclose: ((event: CloseEvent) => void) | null
  send(data: string): void
  close(code?: number): void
}

export type RealtimeConnectionOptions = {
  createSocket: () => RealtimeSocket
  /** Rejects when it could not be asked, which is not the same as signed out. */
  isSessionAlive: () => Promise<boolean>
  onState: (state: RealtimeState) => void
  onTopics: (topics: RealtimeTopic[]) => void
  /** Whatever changed while the socket was down was never announced. */
  onReconnect: () => void
  /** Calls back each time the browser has a network again; returns how to stop that. */
  subscribeToOnline: (onOnline: () => void) => () => void
  retryDelayMs?: (attempt: number) => number
  silenceLimitMs?: number
}

export type RealtimeStore = {
  state: RealtimeState
  setState: (state: RealtimeState) => void
}

export type Refresher = {
  /** Everything under this key, each query at its own pace. */
  refresh: (queryKey: QueryKey) => void
  stop: () => void
}
