import { DropdownMenuTrigger } from '@code-whiskers/ui/components/dropdown-menu'
import { cn } from '@code-whiskers/ui/lib/utils'
import { chosenWords, type FilterTriggerProps, TOOLBAR_BUTTON, TOOLBAR_BUTTON_ACTIVE } from './lib'

/** Says what it filters by until something is chosen, then what was: no chip has to repeat it. */
export function FilterTrigger({
  label,
  icon: Icon,
  chosen,
  title,
  isOnly = false,
}: FilterTriggerProps) {
  return (
    <DropdownMenuTrigger
      data-toolbar={isOnly ? 'menu' : undefined}
      title={title}
      aria-label={chosen.length > 0 ? `${label}: ${chosen.join(', ')}` : label}
      className={cn(TOOLBAR_BUTTON, 'max-w-44', chosen.length > 0 && TOOLBAR_BUTTON_ACTIVE)}
    >
      <Icon className="size-3.5 shrink-0" stroke={1.75} />
      <span className="truncate">{chosenWords(chosen) ?? label}</span>
    </DropdownMenuTrigger>
  )
}
