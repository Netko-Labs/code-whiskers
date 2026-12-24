import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@code-whiskers/ui/components/dropdown-menu'
import { FilterOption } from './filter-option'
import { FilterTrigger } from './filter-trigger'
import { type FacetMenuProps, FILTER_MENU, FILTER_NOTE, labelsOf } from './lib'

const ALL = ''

/** One choice out of a list, or all of it. */
export function FacetMenu({
  label,
  allLabel,
  icon,
  value,
  options,
  onChange,
  note,
  className,
}: FacetMenuProps) {
  // A linked or saved filter stays visible, and removable, when the page no longer offers it.
  const isListed = options.some((option) => option.value === value)
  const choices = value === undefined || isListed ? options : [{ value, label: value }, ...options]

  return (
    <DropdownMenu>
      <FilterTrigger
        label={label}
        icon={icon}
        chosen={value === undefined ? [] : labelsOf(choices, [value])}
        className={className}
      />
      <DropdownMenuContent align="start" sideOffset={6} className={FILTER_MENU}>
        <DropdownMenuRadioGroup
          value={value ?? ALL}
          onValueChange={(next) => onChange(next === ALL ? undefined : String(next))}
        >
          <DropdownMenuRadioItem value={ALL}>{allLabel}</DropdownMenuRadioItem>
          {choices.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              <FilterOption {...option} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {note && <p className={FILTER_NOTE}>{note}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
