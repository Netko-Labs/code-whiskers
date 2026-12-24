import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { TOOLBAR_BUTTON, TOOLBAR_BUTTON_ACTIVE } from '@/components/shared/toolbar'
import type { FacetMenuProps } from './lib'

const ALL = ''

/** One choice out of a list. The trigger names what was chosen, so no chip has to repeat it. */
export function FacetMenu({
  label,
  allLabel,
  icon: Icon,
  value,
  options,
  onChange,
  note,
  className,
}: FacetMenuProps) {
  // A linked or saved filter stays visible, and removable, when the window no longer offers it.
  const listed = options.find((option) => option.value === value)
  const choices = value === undefined || listed ? options : [{ value, label: value }, ...options]
  const chosen = value && (listed?.label ?? value)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={chosen ? `${label}: ${chosen}` : label}
        render={
          <button
            type="button"
            className={cn(TOOLBAR_BUTTON, 'max-w-44', value && TOOLBAR_BUTTON_ACTIVE, className)}
          />
        }
      >
        <Icon className="size-3.5 shrink-0" stroke={1.75} />
        <span className="truncate">{chosen ?? label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="max-h-80 w-auto min-w-48">
        <DropdownMenuRadioGroup
          value={value ?? ALL}
          onValueChange={(next) => onChange(next === ALL ? undefined : String(next))}
        >
          <DropdownMenuRadioItem value={ALL}>{allLabel}</DropdownMenuRadioItem>
          {choices.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              <span className="flex-1 truncate">{option.label}</span>
              {option.count !== undefined && (
                <span className="pl-4 font-mono text-2xs text-muted-foreground tabular-nums">
                  {formatInteger(option.count)}
                </span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {note && <p className="m-0 max-w-56 px-2 py-1.5 text-2xs text-muted-foreground">{note}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
