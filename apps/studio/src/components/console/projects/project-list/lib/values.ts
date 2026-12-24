/** Trailing column widths, shared by the header and every row so they line up. */
export const COLUMN = {
  state: 'w-40 shrink-0 self-center truncate @max-2xl/list:hidden',
  issues: 'w-20 shrink-0 text-right @max-2xl/list:hidden',
  signal: 'w-16 shrink-0 text-right @max-2xl/list:hidden',
  last: 'w-9 shrink-0 text-right @min-2xl/list:hidden',
} as const

export const FOOTER_NOTE =
  'Receiving means something came in the last 24 hours. A project that only sends errors goes quiet while nothing breaks.'
