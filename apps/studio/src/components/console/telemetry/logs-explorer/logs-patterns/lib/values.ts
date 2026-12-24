/** How many lines, when, who and how bad; then the shape they share, and how long ago the last was. */
export const PATTERN_GRID =
  'grid grid-cols-[52px_96px_minmax(0,132px)_44px_minmax(0,1fr)_32px] items-center gap-x-4 px-gutter'
export const PATTERN_INDENT = 'pr-gutter pl-[calc(var(--spacing-gutter)+388px)]'

/** The worker groups the newest lines up to this many and answers with the biggest groups. */
export const SCANNED_LINES = 5_000
export const MAX_PATTERNS = 50
