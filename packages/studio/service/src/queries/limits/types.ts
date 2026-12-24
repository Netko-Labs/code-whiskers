import type { Limits } from '@code-whiskers/studio-domain'

export interface LimitsRecord {
  limits: Limits
  /** Null while every limit still inherits. */
  updatedAt: Date | null
}
