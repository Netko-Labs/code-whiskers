import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconArrowsSort } from '@tabler/icons-react'
import { type SortMenuProps, TOOLBAR_BUTTON } from './lib'

export function SortMenu<Value extends string>({
  value,
  options,
  onValueChange,
  isSpelledOut = false,
}: SortMenuProps<Value>) {
  const label = options.find((option) => option.value === value)?.label ?? 'Sort'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-toolbar={isSpelledOut ? undefined : 'sort'}
        aria-label={`Sort: ${label}`}
        title={`Sort: ${label}`}
        className={cn(
          TOOLBAR_BUTTON,
          !isSpelledOut &&
            'justify-center @max-2xl/toolbar:-order-1 @max-[60rem]/toolbar:w-control-sm @max-[60rem]/toolbar:px-0',
        )}
      >
        <IconArrowsSort className="size-3.5" stroke={1.75} />
        <span className={cn(!isSpelledOut && '@max-[60rem]/toolbar:hidden')}>{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-auto min-w-40">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            const option = options.find((candidate) => candidate.value === next)
            if (option) onValueChange(option.value)
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
