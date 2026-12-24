import type { RealtimeCaller } from '@code-whiskers/studio-api'
import type { RealtimeTopic } from '@code-whiskers/studio-domain'

export type RealtimeContext = { caller: RealtimeCaller }

export type TrackedPeer = {
  close(code?: number, reason?: string): void
  release(): void
}

export type Announcer = {
  announce(topics: RealtimeTopic[]): void
  stop(): void
}
