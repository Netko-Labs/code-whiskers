import type { LimitName, LimitOrigin, Limits } from '@/integrations/studio-api'

/** Every field as the input holds it; empty means the fallback applies. */
export type LimitsDraft = Record<LimitName, string>

export type LimitSpec = {
  name: LimitName
  label: string
  description: string
  max: number
  /** Said after the number. */
  unit?: string
  /** For a retention: what a shorter one deletes. */
  holds?: string
}

export type LimitOrigins = Partial<Record<LimitName, LimitOrigin>>

export type ParsedLimits = {
  /** Null while a field holds something studio would refuse. */
  limits: Limits | null
  errors: Partial<Record<LimitName, string>>
}

export type LimitsForm = {
  draft: LimitsDraft
  errors: ParsedLimits['errors']
  /** What the worker runs with now; empty while it has not said. */
  origins: LimitOrigins
  /** The worker was asked and has not answered yet. */
  isWorkerPending: boolean
  /** What saving deletes, or null when it deletes nothing. */
  loss: string | null
  isEdited: (name: LimitName) => boolean
  isDirty: boolean
  isPending: boolean
  isLoading: boolean
  isError: boolean
  retry: () => void
  setValue: (name: LimitName, value: string) => void
  resetField: (name: LimitName) => void
  reset: () => void
  save: () => void
}

export type LimitFieldProps = {
  form: LimitsForm
  spec: LimitSpec
}
