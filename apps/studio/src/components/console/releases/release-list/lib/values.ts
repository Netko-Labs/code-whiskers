/** Trailing column widths, shared by the header and every row so they line up. */
export const COLUMN = {
  outcome: 'w-48 shrink-0 truncate @max-4xl/list:w-40 @max-2xl/list:hidden',
  events: 'flex w-32 shrink-0 items-center justify-end gap-2.5 @max-2xl/list:hidden',
  places: 'w-56 shrink-0 truncate @max-4xl/list:w-40 @max-2xl/list:hidden',
  age: 'w-9 text-right',
} as const

/** Said under the last row: a version that never reports is not here, whatever was deployed. */
export const FOOTER_NOTE = 'A release is listed once an event or a deploy names its version.'

export const SPARK_WIDTH = 72
export const SPARK_HEIGHT = 16
