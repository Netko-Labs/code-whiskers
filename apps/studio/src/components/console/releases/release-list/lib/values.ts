import type { ReleaseListSearch } from './types'

export const NO_RELEASE_FILTERS = {
  environment: undefined,
  project: undefined,
  q: undefined,
} as const satisfies Partial<ReleaseListSearch>

/** Trailing column widths, shared by the header and every row so they line up. */
export const COLUMN = {
  outcome: 'w-44 shrink-0 self-center truncate @max-2xl/list:hidden',
  trend: 'w-18 shrink-0 self-center @max-2xl/list:hidden',
  events: 'w-12 shrink-0 self-center text-right @max-2xl/list:hidden',
  places: 'w-50 shrink-0 truncate pl-3 @max-4xl/list:hidden',
  age: 'w-9 text-right',
} as const

/** Said under the last row: a version that never reports is not here, whatever was deployed. */
export const FOOTER_NOTE = 'A release is listed once an event or a deploy names its version.'
export const WHOLE_RELEASE_NOTE = 'The numbers are of the whole release, in every environment.'

export const SPARK_WIDTH = 72
export const SPARK_HEIGHT = 16
