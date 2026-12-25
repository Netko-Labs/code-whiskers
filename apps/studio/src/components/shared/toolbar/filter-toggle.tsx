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
  isOnly = false,
}: FilterToggleProps) {
  return (
    <button
      type="button"
      data-toolbar={isOnly ? 'only' : undefined}
      aria-label={isOnly ? label : undefined}
      aria-pressed={isOn}
      title={title}
      onClick={onToggle}
      className={cn(
        TOOLBAR_BUTTON,
        isOnly &&
          'justify-center @max-2xl/toolbar:-order-1 @max-2xl/toolbar:w-control-sm @max-2xl/toolbar:px-0',
        isOn && TOOLBAR_BUTTON_ACTIVE,
      )}
    >
      <Icon className="size-3.5" stroke={1.75} />
      <span className={cn(isOnly && '@max-2xl/toolbar:hidden')}>{label}</span>
      {count !== undefined && (
        <span className="font-mono font-normal text-muted-foreground tabular-nums">
          {formatInteger(count)}
        </span>
      )}
    </button>
  )
}
