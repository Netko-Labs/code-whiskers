import type { IssueLifecycle } from '@code-whiskers/studio-domain'

export interface WhiskersHealth {
  /** `refused`: it is well, and will not take studio's token. */
  status: 'ok' | 'degraded' | 'refused' | 'unreachable'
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

export interface WhiskersRequest {
  body?: object
  /** `POST` with a body, else `GET`. */
  method?: 'GET' | 'POST'
  timeoutMs?: number
}

export interface AnswerSchema<T> {
  safeParse: (answer: unknown) => { data?: T }
}
