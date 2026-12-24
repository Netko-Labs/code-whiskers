import { Popover, PopoverContent, PopoverTrigger } from '@code-whiskers/ui/components/popover'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconClock } from '@tabler/icons-react'
import { useState } from 'react'
import { TOOLBAR_BUTTON, TOOLBAR_BUTTON_ACTIVE } from '@/components/shared/toolbar'
import { isPinned, rangeLabel } from '../telemetry-time'
import type { RangePickerProps } from './lib'
import { RangeChoices } from './range-choices'

/** As far back as telemetry is kept, or an exact window; every telemetry page has this one. */
export function RangePicker({ search, fallback, onChange, className }: RangePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const pinned = isPinned(search)

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className={cn(TOOLBAR_BUTTON, pinned && TOOLBAR_BUTTON_ACTIVE, className)}>
        <IconClock className="size-3.5" stroke={1.75} />
        <span className={cn(pinned && 'font-mono tabular-nums')}>
          {rangeLabel(search, fallback)}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-[264px] gap-0 p-1.5">
        <RangeChoices
          search={search}
          fallback={fallback}
          onPick={(patch) => {
            setIsOpen(false)
            onChange(patch)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
