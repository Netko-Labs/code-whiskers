import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { type FilterToggleProps, TOOLBAR_BUTTON, TOOLBAR_BUTTON_ACTIVE } from './lib'

/** A filter that is only on or off, among the ones that open a menu. */
export function FilterToggle({
  label,
  icon: Icon,
  isOn,
  onToggle,
  count,
  title,
}: FilterToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      title={title}
      onClick={onToggle}
      className={cn(TOOLBAR_BUTTON, isOn && TOOLBAR_BUTTON_ACTIVE)}
    >
      <Icon className="size-3.5" stroke={1.75} />
      {label}
      {count !== undefined && (
        <span className="font-mono font-normal text-muted-foreground tabular-nums">
          {formatInteger(count)}
        </span>
      )}
    </button>
  )
}
