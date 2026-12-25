import { Popover, PopoverContent, PopoverTrigger } from '@code-whiskers/ui/components/popover'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconSelector } from '@tabler/icons-react'
import { useState } from 'react'
import { TOOLBAR_BUTTON, TOOLBAR_BUTTON_ACTIVE } from '@/components/shared/toolbar'
import { SCOPE_ICONS, type ScopePickerProps, useScopeChoices } from './lib'
import { ScopeMenu } from './scope-menu'

/** What every list is narrowed to: one repository, one project, or everything. */
export function ScopePicker({ className }: ScopePickerProps) {
  const [isOpen, setOpen] = useState(false)
  const choices = useScopeChoices()
  const { current } = choices
  const Icon = SCOPE_ICONS[current.kind]

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        data-toolbar="scope"
        className={cn(
          TOOLBAR_BUTTON,
          'min-w-0 max-w-56 shrink',
          current.value && TOOLBAR_BUTTON_ACTIVE,
          className,
        )}
      >
        <Icon className="size-3.5 shrink-0" stroke={1.75} />
        <span className="sr-only">Scope: </span>
        <span className="min-w-0 truncate">{current.label}</span>
        <IconSelector className="ml-auto size-3 shrink-0" stroke={1.75} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        aria-label="Scope"
        className="w-[max(18rem,var(--anchor-width))] gap-0 overflow-hidden p-0"
      >
        <ScopeMenu choices={choices} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}
