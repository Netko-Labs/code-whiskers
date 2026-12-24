import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconFilter } from '@tabler/icons-react'
import { FilterOption } from './filter-option'
import { FilterTrigger } from './filter-trigger'
import { FILTER_MENU, FILTER_NOTE, type FilterMenuProps, labelsOf } from './lib'

/** Any number of choices out of a list; each one toggles. */
export function FilterMenu({
  label,
  icon = IconFilter,
  options,
  selected,
  onToggle,
  emptyText = 'Nothing to filter by yet',
  className,
}: FilterMenuProps) {
  return (
    <DropdownMenu>
      <FilterTrigger
        label={label}
        icon={icon}
        chosen={labelsOf(options, selected)}
        className={className}
      />
      <DropdownMenuContent align="start" sideOffset={6} className={FILTER_MENU}>
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={selected.includes(option.value)}
            onCheckedChange={() => onToggle(option.value)}
          >
            <FilterOption {...option} />
          </DropdownMenuCheckboxItem>
        ))}
        {options.length === 0 && <p className={FILTER_NOTE}>{emptyText}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
