import type { Limits, ReviewerCredentialName, ReviewerSettings } from '@code-whiskers/studio-domain'

export interface ReviewerSettingRow {
  key: string
  value: unknown
  updatedAt: Date
}

interface ReviewerCredentialPresence {
  name: ReviewerCredentialName
  isSet: boolean
  /** False once ENCRYPTION_KEY is another one than it was stored under. */
  isReadable: boolean
  updatedAt: Date | null
}

export interface ReviewerSettingsRecord {
  settings: ReviewerSettings
  credentials: ReviewerCredentialPresence[]
  /** Null while every knob still inherits. */
  updatedAt: Date | null
}

/** Only ever sent to whiskers over `/api/internal/reviewer`. */
export interface ReviewerSecrets {
  settings: ReviewerSettings
  credentials: Partial<Record<ReviewerCredentialName, string>>
  limits: Limits
}
