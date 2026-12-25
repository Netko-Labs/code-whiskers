import type { IssueLifecycle } from '@code-whiskers/studio-domain'

export interface WhiskersHealth {
  status: 'ok' | 'degraded' | 'unreachable'
  latencyMs: number | null
  checkedAt: Date
  release: string | null
}

/** Null `issues`: whiskers takes none for now (`isAway`), or would not take this one. */
export interface MirrorAnswer {
  issues: IssueLifecycle[] | null
  isAway: boolean
}

export interface FindingDecision {
  repo: string
  file: string
  title: string
}
