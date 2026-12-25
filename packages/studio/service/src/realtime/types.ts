import type { RealtimeTopic } from '@code-whiskers/studio-domain'

export type RealtimeListener = (topics: RealtimeTopic[]) => void

export interface RealtimeBus {
  publish(topics: RealtimeTopic[]): void
  subscribe(listener: RealtimeListener): () => void
}

/** Why a socket may not stay: its session ended, or its person lost their last way in. */
export type RealtimeRefusal = 'signed-out' | 'no-access'

export interface OpenSocket {
  sessionId: string
  userId: string
  end(why: RealtimeRefusal): void
}
