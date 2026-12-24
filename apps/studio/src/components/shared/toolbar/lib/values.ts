export const TOOLBAR_BUTTON =
  'focus-ring inline-flex h-control-sm shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2 font-medium text-2xs text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground aria-expanded:bg-surface-selected aria-expanded:text-foreground'

export const TOOLBAR_BUTTON_ACTIVE = 'border-foreground/25 text-foreground'

/** Drawn by `Segmented`; on their own for a row of links: this around them, `SEGMENT` on each. */
export const SEGMENTED =
  'flex h-control-sm shrink-0 items-center gap-0.5 rounded-md border border-border bg-surface-subtle p-0.5'

/** The chosen look follows `aria-checked`, or the `aria-current` a router link sets on itself. */
export const SEGMENT =
  'focus-ring flex h-full items-center gap-1.5 rounded-sm px-2 font-medium text-2xs text-muted-foreground transition-colors duration-fast hover:text-foreground aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-raised aria-[current]:bg-background aria-[current]:text-foreground aria-[current]:shadow-raised dark:aria-checked:bg-surface-selected dark:aria-[current]:bg-surface-selected'

export const SEGMENT_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
}

export const SEARCH_FOCUS_KEY = '/'
