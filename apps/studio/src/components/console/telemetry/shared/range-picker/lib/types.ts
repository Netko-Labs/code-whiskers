import type { RangeKey, RangeSearch } from '../../telemetry-time'

/** Always all three, so the caller can merge it over the URL it has. */
export type RangePatch = {
  range?: RangeKey
  from: number | undefined
  to: number | undefined
}

export type RangePickerProps = {
  search: RangeSearch
  fallback: RangeKey
  onChange: (patch: RangePatch) => void
  className?: string
}

export type RangeChoicesProps = {
  search: RangeSearch
  fallback: RangeKey
  onPick: (patch: RangePatch) => void
}

/** What a `datetime-local` field holds: the reader's own clock, to the minute. */
export type RangeDraft = {
  from: string
  to: string
}

export type RangeForm = {
  draft: RangeDraft
  error: string | null
  setEnd: (end: keyof RangeDraft, value: string) => void
  submit: () => void
}

export type RangeOutcome = { from: number; to: number } | { error: string }
