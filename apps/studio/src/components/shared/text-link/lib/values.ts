/**
 * In a text somebody wrote, where links may stand on neighbouring lines: with a finger's area each
 * would cover the one above it, so these stay as high as their line.
 */
export const PROSE_LINK =
  'focus-ring rounded-sm text-foreground underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-foreground'

/** Inside a sentence color alone does not tell a link from the words around it. */
export const INLINE_LINK = `tap-area ${PROSE_LINK}`

/** A name, an id or a number that leads somewhere looks like the evidence it is until pointed at. */
export const QUIET_LINK =
  'focus-ring tap-area rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline'

export const WAY_ON =
  'focus-ring tap-area inline-flex shrink-0 items-center gap-1 rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground'

/** As tall as the words beside it, whatever their size. */
export const LINK_ARROW = 'size-[1.1em] shrink-0'
