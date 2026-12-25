import type { RealtimeCaller, RealtimeRefusal } from '@code-whiskers/studio-api'
import type { RealtimeServerMessage, RealtimeTopic } from '@code-whiskers/studio-domain'

export type RealtimeContext = { caller: RealtimeCaller | RealtimeRefusal }

export type TrackedPeer = {
  close(code?: number, reason?: string): void
  release(): void
}

export type Announcer = {
  announce(topics: RealtimeTopic[]): void
  stop(): void
}

export type Invalidation = Extract<RealtimeServerMessage, { type: 'invalidate' }>
