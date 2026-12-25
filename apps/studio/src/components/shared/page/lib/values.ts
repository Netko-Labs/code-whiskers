import type { PageTabsProps, PageWidth } from './types'

/** What the router knows a page's scroll container by. */
export const PAGE_SCROLLER = 'page'

export const PAGE_WIDTH: Record<PageWidth, string> = {
  full: 'w-full',
  default: 'mx-auto w-full max-w-[1200px]',
  narrow: 'mx-auto w-full max-w-[760px]',
}

/**
 * Evidence left and what surrounds it in a rail right, or under it where there is no room. The page's
 * own width decides, so the `Page` around it is a `@container`.
 */
export const RAIL_COLUMNS =
  'grid gap-x-12 gap-y-8 @5xl:grid-cols-[minmax(0,1fr)_280px] @6xl:grid-cols-[minmax(0,1fr)_320px]'

/** The same under a `PageHeader`. */
export const PAGE_COLUMNS = `${RAIL_COLUMNS} px-gutter pt-2 pb-10`

/** For a rail that is short, or scrolls by itself: it stays while the evidence goes by. */
export const RAIL_STICKY = '@5xl:sticky @5xl:top-6 @5xl:self-start'

/** What a word like "All" is short of 40px a finger gets before it, and the word stays where it is. */
export const SHORT_TAB =
  'pointer-coarse:before:absolute pointer-coarse:before:inset-y-0 pointer-coarse:before:right-0 pointer-coarse:before:left-[min(0px,calc(100%-40px))]'

/** Each tab pads 8px around its words; the row takes that back where it comes first. */
export const TABS_PLACEMENT: Record<NonNullable<PageTabsProps['placement']>, string> = {
  header: '-mx-gutter -mb-px h-10 px-[calc(var(--gutter)-8px)]',
  /* The toolbar pads 8px and draws a 1px rule; the tabs run through both, however tall its controls
     are. Under 960px it wraps, and they take its last row so the active rule is still on the hairline,
     leaving a finger 2px of what stands above them. */
  toolbar:
    '-mt-2 -mb-[9px] min-h-[45px] self-stretch pointer-coarse:@max-[60rem]/toolbar:-mt-1.5 @min-[60rem]/toolbar:first:-ml-2 @max-[60rem]/toolbar:order-last @max-[60rem]/toolbar:-mx-gutter @max-[60rem]/toolbar:grow @max-[60rem]/toolbar:basis-full @max-[60rem]/toolbar:px-[calc(var(--gutter)-8px)]',
}

/** Varied widths so a skeleton reads as text, not as a barcode. */
export const SKELETON_WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3', 'w-2/3'] as const
