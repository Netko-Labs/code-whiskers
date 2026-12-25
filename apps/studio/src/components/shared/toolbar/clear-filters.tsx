import { useFocusAround } from '@/shared/dom-events'
import type { ClearButtonProps, ClearFiltersProps } from './lib'

function ClearButton({ onClear }: ClearButtonProps) {
  const leaveFocusAround = useFocusAround()
  return (
    <button
      type="button"
      data-toolbar="clear"
      onClick={({ currentTarget }) => {
        leaveFocusAround(currentTarget)
        onClear()
      }}
      aria-label="Clear filters"
      className="focus-ring tap-area h-control-sm animate-enter rounded-md px-2 text-2xs text-muted-foreground transition-colors hover:text-foreground"
    >
      Clear
    </button>
  )
}

/** Behind the last filter while one is on: every one of them off in one press. */
export function ClearFilters({ isShown, onClear }: ClearFiltersProps) {
  return isShown ? <ClearButton onClear={onClear} /> : null
}
