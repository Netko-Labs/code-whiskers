import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import type { MachineRowProps } from '../lib'
import { FactRows } from './fact-rows'

export function MachineRow({ group }: MachineRowProps) {
  const [isOpen, setOpen] = useState(false)

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
        className="group focus-ring flex w-full min-w-0 items-center gap-4 rounded-sm py-0.5 text-left pointer-coarse:py-1.5 font-mono text-xs leading-5"
      >
        <span className="w-[15ch] shrink-0 truncate text-muted-foreground">{group.title}</span>
        <span className="min-w-0 truncate text-foreground">{isOpen ? '' : group.summary}</span>
        <IconChevronRight
          aria-hidden
          stroke={1.75}
          className={cn(
            'ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-fast group-hover:text-foreground',
            isOpen && 'rotate-90',
          )}
        />
      </button>
      {isOpen && (
        <div className="mb-2 animate-enter border-border border-l pl-3">
          <FactRows facts={group.facts} />
        </div>
      )}
    </div>
  )
}
