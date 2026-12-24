/** The top bar and the toolbar at its tallest cover this much; under them is out of sight. */
export const TOP_MARGIN = 170

/** Either side of a line, for "what else was going on". */
export const AROUND_MS = 30_000

/** Time, service, level; then the message. */
export const LINE_GRID =
  'grid grid-cols-[92px_minmax(0,132px)_44px_minmax(0,1fr)] items-baseline gap-x-4 px-gutter'
/** In line with the message of the row above. */
export const MESSAGE_INDENT = 'pr-gutter pl-[calc(var(--spacing-gutter)+316px)]'
