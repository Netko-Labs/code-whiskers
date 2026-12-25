import type { Issue, ProjectKey } from '@code-whiskers/whiskers-domain'

/** `values` are its objects and lists, for a door whose limits count them. */
export type IngestBody =
  | { ok: true; bytes: Uint8Array; values: number }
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

/** A body of which only the head was read, and where the rest of it comes from. */
export interface BegunBody {
  head: Uint8Array
  rest: AsyncIteratorObject<Uint8Array, undefined>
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

/** A stack's frame, with whatever its SDK put in it. */
export type SentFrame = Record<string, unknown>
