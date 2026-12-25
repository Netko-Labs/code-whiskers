import type { Issue, ProjectKey } from '@code-whiskers/whiskers-domain'

export type IngestBody =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; status: 400 | 413 | 415; error: string }

/**
 * Bytes accepted on the wire, and what a body may unpack to: bytes, and objects and lists, each of
 * which can be two characters long and takes over a hundred bytes once it is parsed.
 */
export interface BodyLimits {
  sent: number
  decoded: number
  values?: number
}

export type IssueLifecycleFields = Pick<
  Issue,
  | 'status'
  | 'resolvedInRelease'
  | 'resolvedAt'
  | 'archivedUntil'
  | 'archiveUntilEvents'
  | 'archiveUntilUsers'
  | 'eventCount'
  | 'userCount'
>

export interface IngestedEventContext {
  release: string | null
  /** When `release` first reached the project; only looked up when `needsReleaseAge` says so. */
  releaseFirstSeenAt: Date | null
  now: Date
}

/** What lands in a project: an SDK's error events, OTLP log lines, OTLP spans. */
export type ProjectSignal = 'event' | 'log' | 'span'

export type KeyCheck = Pick<ProjectKey, 'id' | 'publicKey' | 'isEnabled'>

export type KeyDeletion = 'allowed' | 'missing' | 'last-enabled'
