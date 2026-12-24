import type { RangePatch } from '../../range-picker'
import type { RangeKey, RangePreset, RangeSearch } from '../../telemetry-time'

export type QuietSignal = 'logs' | 'traces' | 'services'

/** Why there is nothing to show; only `never` is a reason to talk about setting up. */
export type QuietReason =
  | { kind: 'filtered' }
  | { kind: 'never' }
  | { kind: 'earlier'; lastAt: Date; preset: RangePreset }
  | { kind: 'expired'; lastAt: Date }
  | { kind: 'unknown' }

export type QuietInput = {
  isFiltered: boolean
  /** `null`: nothing was ever sent. `undefined`: the worker did not say. */
  lastAt: Date | null | undefined
  retentionDays: number
}

export type QuietWindowProps = {
  signal: QuietSignal
  search: RangeSearch
  fallback: RangeKey
  /** The words searched for. */
  query?: string
  /** Something else narrows the list too. */
  isFiltered: boolean
  onClear: () => void
  onRange: (patch: RangePatch) => void
}

export type QuietCopy = {
  /** One of what is missing. */
  noun: string
  /** What the newest one is called: "The newest line is 3h old". */
  newest: string
  setupTitle: string
  setupDescription: string
}

export type QuietState = {
  /** Undefined while the worker is being asked when it last heard something. */
  reason: QuietReason | undefined
  retentionDays: number
  projectId: string | undefined
}
