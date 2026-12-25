import type { RealtimeTopic } from './types'

export const REALTIME_PATH = '/realtime'
export const RECONNECT_BASE_MS = 1_000
export const RECONNECT_MAX_MS = 30_000
/** The server pings every 30 s; quieter than this, the connection is gone. */
export const SILENCE_LIMIT_MS = 45_000
/** How soon a query that was still answering when a change came in is looked at again. */
export const RECHECK_MS = 200
export const CLOSE_NORMAL = 1000
export const CLOSE_SESSION_EXPIRED = 4001
export const CLOSE_NO_ACCESS = 4003
export const PONG = JSON.stringify({ type: 'pong' })

/** Which whiskers queries each topic makes stale — prefixes under the `whiskers` root key. */
export const TOPIC_QUERY_KEYS: Record<RealtimeTopic, string[]> = {
  reviews: ['reviews', 'overview', 'instance', 'hotspots'],
  issues: [
    'issues',
    'issue',
    'issue-events',
    'issue-event',
    'overview',
    'releases',
    'projects',
    'project',
    'latest-issue',
    'project-environments',
  ],
  logs: ['logs', 'log-patterns', 'services', 'latest-telemetry', 'project'],
  traces: ['traces', 'trace', 'services', 'latest-telemetry', 'project'],
  alerts: [],
  memory: [],
  triage: [],
  repositories: [],
}

/**
 * Studio's own queries a topic makes stale. What people decide has a topic to itself: the worker
 * announces `issues` every second of a busy hour, and no event changes who took an item.
 */
export const TOPIC_STUDIO_QUERY_KEYS: Partial<Record<RealtimeTopic, string[]>> = {
  issues: ['alerts'],
  reviews: ['alerts'],
  alerts: ['alerts', 'alert-firings', 'integrations'],
  memory: ['memory', 'memory-activity'],
  triage: ['triage', 'triage-activity'],
  repositories: ['repositories', 'orgs', 'installations', 'members', 'saved-queries'],
}
