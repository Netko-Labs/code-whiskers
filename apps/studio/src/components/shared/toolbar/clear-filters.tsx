import type { ClearFiltersProps } from './lib'

/** Behind the last filter while one is on: every one of them off in one press. */
export function ClearFilters({ isShown, onClear }: ClearFiltersProps) {
  if (!isShown) return null
  return (
    <button
      type="button"
      data-toolbar="clear"
      onClick={onClear}
      aria-label="Clear filters"
      className="focus-ring tap-area h-control-sm animate-enter rounded-md px-2 text-2xs text-muted-foreground transition-colors hover:text-foreground"
    >
      Clear
    </button>
  )
}
