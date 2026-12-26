import type { RovingMove, RowDensity } from './types'

export const LIST_SELECTOR = '[data-slot="data-list"], [role="tree"]'
export const ROW_SELECTOR = '[data-slot="data-row"]'
export const ITEM_SELECTOR = '[role="listitem"], tr'
export const OPEN_ROW = '[data-selected="true"]'

export const FOCUSABLE_ROW = 'a[href], button, [tabindex]'

export const ROVING_KEYS: Record<string, RovingMove> = {
  ArrowDown: 1,
  j: 1,
  ArrowUp: -1,
  k: -1,
  Home: 'first',
  End: 'last',
}

/** Of a list that comes whole: thousands in one go hold the page still for a second. */
export const ROWS_AT_ONCE = 250

/** How many pages of a tab Safari goes back; other browsers keep fewer. */
export const LONGEST_HISTORY = 100

/** Of a list that Back may return to: its row, and as many around it as may be dealt with by then. */
export const ADDRESSES_KEPT = 50

/** The arrows scroll the page until the focus is in the list. */
export const ENTRY_KEYS = ['j', 'k']

/** Its scroll margin is the filter bar's height: the bar sticks, and would cover a row the keys reach. */
export const DATA_ROW =
  'group/row focus-ring-inset relative flex w-full min-w-0 scroll-mt-12 gap-3 px-gutter text-left text-foreground text-ui transition-colors duration-fast hover:bg-surface-hover data-[selected=true]:bg-surface-selected'

/**
 * The one link or button that fills a row holding other controls: it cannot contain them, so they sit
 * beside it as `ROW_CONTROL`. Focused, it looks like a row that is a link itself.
 */
export const ROW_LINK =
  'outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring'

/**
 * Above the link that fills the row, below the filter bar the list scrolls under. A button that waits
 * lets the pointer through, and here the second half of a double click would open the row.
 */
export const ROW_CONTROL = 'relative z-[1] data-disabled:pointer-events-auto'

/** What names the columns, also over a table that draws its own rows. */
export const COLUMN_LABELS = 'border-border border-b font-medium text-2xs text-muted-foreground'

/** Edge to edge, a hairline ends every row; in a page that has air around the list it needs none. */
export const EDGE_LIST = 'border-rule-soft border-b divide-y divide-rule-soft'

/** Rows pad by the gutter token, so narrowing it here keeps every part of the list in line. */
export const INSET_LIST =
  '-mx-2 [--gutter:8px] [&>[role=listitem]]:rounded-md [&_[data-slot=data-row]]:rounded-md'

/** Below 672px of the list's own width a row is two lines: what it is, then the quieter one. */
export const ROW_TEXT =
  'flex min-w-0 flex-1 items-baseline gap-3 @max-2xl/list:flex-col @max-2xl/list:items-stretch @max-2xl/list:gap-0'

/** Two lines at any width. */
export const ROW_LINES = 'flex min-w-0 flex-1 flex-col'

/**
 * Two lines of a right-to-left title start at the right: Chrome clips their ellipsis anywhere else.
 * One line is no wider than its words, so it stands beside the ring in any direction.
 */
export const ROW_TITLE =
  'min-w-0 truncate font-medium @max-2xl/list:line-clamp-2 @max-2xl/list:w-fit @max-2xl/list:max-w-full @max-2xl/list:whitespace-normal @max-2xl/list:break-words @max-2xl/list:text-start'

/** Where a row folds, a fact stays whole: a line would break at the hyphen of a name. */
export const ROW_FACT = '@max-2xl/list:inline-block @max-2xl/list:max-w-full'

/**
 * Beside a name on one line: it gives way before the name does, down to its `basis-*`, and takes no
 * more room than it fills.
 */
export const GIVES_WAY = 'min-w-0 max-w-max shrink-0 grow truncate'

/** Under 896px the columns beside a name leave it no room, so its words stack there already. */
const STACKED_BESIDE_COLUMNS =
  '@max-4xl/list:*:data-[slot=row-text]:flex-col @max-4xl/list:*:data-[slot=row-text]:items-stretch @max-4xl/list:*:data-[slot=row-text]:gap-0 @max-4xl/list:**:data-[slot=row-title]:max-w-full @max-4xl/list:**:data-[slot=row-description]:text-2xs'

/** One line is centred in its row. With more, the ring stays on the line of the title. */
export const ROW_DENSITY: Record<RowDensity, string> = {
  default:
    'h-row items-center @max-2xl/list:h-auto @max-2xl/list:min-h-row @max-2xl/list:items-start @max-2xl/list:py-2',
  compact:
    'h-row-compact items-center @max-2xl/list:h-auto @max-2xl/list:min-h-row @max-2xl/list:items-start @max-2xl/list:py-2',
  columns: `h-row items-center @max-4xl/list:h-auto @max-4xl/list:min-h-row @max-4xl/list:items-start @max-4xl/list:py-2 ${STACKED_BESIDE_COLUMNS}`,
  auto: 'min-h-row items-start py-2',
}

export const SKELETON_TITLE_WIDTHS = ['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3', 'w-[45%]'] as const
