import type { IngestLimits } from '../limits'

/** Each project has a budget for either. */
export type Signal = keyof IngestLimits

/** `at` is a reading of the process's own clock, which nobody sets back. */
export interface Budget {
  /** Below zero once a batch took more than there was. */
  left: number
  at: number
}

/** An answer to somebody whose project has used up its budget. */
export interface Refusal {
  /** Until something fits again, as `Retry-After` has it. */
  waitSeconds: number
  error: string
}
