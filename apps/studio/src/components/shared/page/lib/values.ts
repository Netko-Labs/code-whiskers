import type { PageTabsProps, PageWidth } from './types'

/** What the router knows a page's scroll container by. */
export const PAGE_SCROLLER = 'page'

export const PAGE_WIDTH: Record<PageWidth, string> = {
  full: 'w-full',
  default: 'mx-auto w-full max-w-[1200px]',
  narrow: 'mx-auto w-full max-w-[760px]',
}

/**
 * Each tab pads 8px around its words, so even "All" is wide enough to press; the row takes that back
 * where it comes first, and the words start on the gutter.
 */
export const TABS_PLACEMENT: Record<NonNullable<PageTabsProps['placement']>, string> = {
  header: '-mx-gutter -mb-px h-10 px-[calc(var(--gutter)-8px)]',
  /* The toolbar pads 8px and draws a 1px rule; the tabs run through both. Under 960px it wraps, and
     they take its last row so the active rule is still on the hairline. */
  toolbar:
    'first:-ml-2 -mt-2 -mb-[9px] h-11 @max-[60rem]/toolbar:order-last @max-[60rem]/toolbar:-mx-gutter @max-[60rem]/toolbar:h-10 @max-[60rem]/toolbar:grow @max-[60rem]/toolbar:basis-full @max-[60rem]/toolbar:px-[calc(var(--gutter)-8px)]',
}

/** Varied widths so a skeleton reads as text, not as a barcode. */
export const SKELETON_WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3', 'w-2/3'] as const

/** A sentence keeps 14rem to be read in; actions that don't fit beside that go under it. */
export const HEADER_WITH_WORDS = 'grow basis-56'
