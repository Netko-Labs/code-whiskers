import { cn } from '@code-whiskers/ui/lib/utils'
import type { ScopeCardProps } from './lib'

export function ScopeCard({ choice, isSelected, onSelect }: ScopeCardProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col gap-1 rounded-lg border p-3 transition-colors duration-fast has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
        isSelected ? 'border-foreground bg-surface-selected' : 'border-border hover:border-ring',
      )}
    >
      <span className="flex items-center gap-2 font-medium text-ui">
        <input
          type="radio"
          name="api-key-scope"
          value={choice.value}
          checked={isSelected}
          onChange={onSelect}
          className="size-3.5 accent-foreground outline-none"
        />
        {choice.label}
      </span>
      <span className="text-pretty text-2xs text-muted-foreground">{choice.description}</span>
    </label>
  )
}
