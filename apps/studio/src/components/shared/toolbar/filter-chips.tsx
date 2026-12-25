import { cn } from '@code-whiskers/ui/lib/utils'
import { IconX } from '@tabler/icons-react'
import { useFocusAround } from '@/shared/dom-events'
import { type FilterChipProps, type FilterChipsProps, TOOLBAR_CHIPS } from './lib'

function FilterChip({ label, value, onRemove }: FilterChipProps) {
  const leaveFocusAround = useFocusAround()
  return (
    <span className="inline-flex h-control-sm animate-enter-scale items-center rounded-md border border-border bg-surface-subtle text-2xs">
      <span className="px-2 text-muted-foreground">{label}</span>
      <span
        title={value}
        className="max-w-48 truncate border-border border-l px-2 font-mono text-foreground"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={({ currentTarget }) => {
          leaveFocusAround(currentTarget)
          onRemove()
        }}
        aria-label={`Remove ${label} filter`}
        className="focus-ring-inset tap-area flex h-full items-center rounded-r-[inherit] border-border border-l px-1.5 pointer-coarse:px-2.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
      >
        <IconX className="size-3" stroke={2} />
      </button>
    </span>
  )
}

/** What a link narrowed the page to and no menu of its toolbar shows, on a line under those. */
export function FilterChips({ chips }: FilterChipsProps) {
  if (chips.length === 0) return null

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', TOOLBAR_CHIPS)}>
      {chips.map(({ key, ...chip }) => (
        <FilterChip key={key} {...chip} />
      ))}
    </div>
  )
}
