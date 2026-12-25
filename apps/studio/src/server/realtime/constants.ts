import type { RealtimeRefusal } from '@code-whiskers/studio-api'
import type { RealtimeTopic } from '@code-whiskers/studio-domain'

export const REALTIME_ROUTE = '/realtime'
// Between two messages about changes on one socket.
export const ANNOUNCE_PAUSE_MS = 1_000
// Under Traefik's idle timeout, so a quiet socket is never cut by the proxy.
export const PING_INTERVAL_MS = 30_000
export const PONG_GRACE_MS = 5_000
export const CLOSE_SESSION_EXPIRED = 4001
export const CLOSE_REFUSED: Record<RealtimeRefusal, number> = {
  'signed-out': CLOSE_SESSION_EXPIRED,
  'no-access': 4003,
}
export const CLOSE_GOING_AWAY = 1001
export const CLOSE_UNRESPONSIVE = 4002
export const CLOSE_TOO_BIG = 1009
// The only thing a client ever sends is a pong.
export const MAX_CLIENT_MESSAGE_CHARS = 256
// Tabs of a console that did not pass over unknown topics drop a whole message that names one, so
// these travel alone. Nothing has to once no such tab can be open.
export const LATE_TOPICS: ReadonlySet<RealtimeTopic> = new Set(['triage', 'repositories'])
