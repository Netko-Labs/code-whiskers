export const TOOLBAR_BUTTON =
  'focus-ring tap-area inline-flex h-control-sm shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2 font-medium text-2xs text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground aria-expanded:bg-surface-selected aria-expanded:text-foreground'

export const TOOLBAR_BUTTON_ACTIVE = 'border-foreground/25 text-foreground'

/**
 * Beside a search the scope is 128px wide here. The two, an only filter and the sort add up to the
 * width of the first line (`TOOLBAR_SEARCH`), so the filters always start on the next one. Without a
 * search the scope takes what the line has left. Each is known by its name, never by its place: an
 * open popover puts a focus guard in front of its trigger. "Clear" comes with the first letter typed,
 * so it ends the filters' line, in the gutter with its padding: before the range it would push that
 * away. Beside an only filter it would have a line to itself, for what that filter and the field each
 * undo.
 */
export const TOOLBAR_NARROW =
  '[--toolbar-lead:0px] [--toolbar-only:0px] [--toolbar-sort:0px] has-data-[toolbar=scope]:[--toolbar-lead:137px] has-data-[toolbar=only]:[--toolbar-only:calc(var(--control-sm)+8px)] has-data-[toolbar=sort]:[--toolbar-sort:calc(var(--control-sm)+8px)] @max-2xl/toolbar:*:data-[toolbar=scope]:-order-3 @max-2xl/toolbar:*:data-[toolbar=scope]:max-w-none @max-2xl/toolbar:*:data-[toolbar=scope]:grow @max-2xl/toolbar:*:data-[toolbar=scope]:basis-32 @max-2xl/toolbar:has-data-[toolbar=search]:*:data-[toolbar=scope]:grow-0 @max-2xl/toolbar:*:data-[toolbar=clear]:order-1 @max-2xl/toolbar:*:data-[toolbar=clear]:-mr-2 @max-2xl/toolbar:has-data-[toolbar=only]:*:data-[toolbar=clear]:hidden'

/**
 * In a narrow toolbar the menu that is a list's one filter would have a line to itself: it ends the
 * line of the tabs, which give it the room. "Clear" comes before it: behind it, it would push the
 * button away under a menu that stays open for the next choice.
 */
export const TOOLBAR_NARROW_MENU =
  '@max-2xl/toolbar:*:data-[toolbar=menu]:order-10000 @max-2xl/toolbar:has-data-[toolbar=menu]:*:data-[toolbar=clear]:order-last @max-2xl/toolbar:has-data-[toolbar=menu]:*:data-[toolbar=clear]:mr-0 @max-2xl/toolbar:has-data-[toolbar=menu]:*:data-[toolbar=tabs]:mr-0 @max-2xl/toolbar:has-data-[toolbar=menu]:*:data-[toolbar=tabs]:basis-0'

export const TOOLBAR_SEARCH =
  'group/search tap-area flex h-control-sm w-[240px] min-w-0 cursor-text items-center gap-2 rounded-md border border-border bg-background px-2 transition-colors focus-within:border-ring/60 focus-within:ring-2 focus-within:ring-ring/20 @min-[0px]/toolbar:grow-[9] @min-2xl/toolbar:max-w-60 @min-2xl/toolbar:basis-24 @max-2xl/toolbar:-order-2 @max-2xl/toolbar:basis-[calc(100%-var(--toolbar-lead)-var(--toolbar-only)-var(--toolbar-sort))]'

export const TOOLBAR_SEARCH_TEXT =
  'min-w-0 flex-1 text-ellipsis bg-transparent text-ui outline-none placeholder:text-faint pointer-coarse:text-base'

export const TOOLBAR_SEARCH_BUTTON =
  'focus-ring tap-area shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground'

/** Where the tabs stand on the first line, the hairline they need runs between it and the chips. */
export const TOOLBAR_CHIPS =
  '@max-2xl/toolbar:order-1 @min-[0px]/toolbar:grow @min-[0px]/toolbar:basis-full @min-[60rem]/toolbar:-mx-gutter @min-[60rem]/toolbar:border-border @min-[60rem]/toolbar:border-t @min-[60rem]/toolbar:px-gutter @min-[60rem]/toolbar:pt-2'

export const FILTER_MENU =
  'max-h-[min(--spacing(80),var(--available-height))] w-auto min-w-48 max-w-80'
export const FILTER_NOTE = 'm-0 max-w-56 px-2 py-1.5 text-2xs text-muted-foreground'

/** Drawn by `Segmented`; on their own for a row of links: this around them, `SEGMENT` on each. */
export const SEGMENTED =
  'flex h-control-sm shrink-0 items-center gap-0.5 rounded-md border border-border bg-surface-subtle p-0.5'

/** The chosen look follows `aria-checked`, or the `aria-current` a router link sets on itself. */
export const SEGMENT =
  'focus-ring tap-area flex h-full items-center justify-center gap-1.5 rounded-sm px-2 pointer-coarse:min-w-10 font-medium text-2xs text-muted-foreground transition-colors duration-fast hover:text-foreground aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-raised aria-[current]:bg-background aria-[current]:text-foreground aria-[current]:shadow-raised dark:aria-checked:bg-surface-selected dark:aria-[current]:bg-surface-selected'

export const SEGMENT_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
}

export const SEARCH_FOCUS_KEY = '/'
