import { cn } from '@code-whiskers/ui/lib/utils'
import { DataListHeader } from '@/components/shared/data-list'
import { type MemoryListHeaderProps, NOTE_GRID } from './lib'

export function MemoryListHeader({ tab }: MemoryListHeaderProps) {
  return (
    <div aria-hidden className="@container/list">
      <DataListHeader
        className={cn('@max-2xl/list:hidden @min-2xl/list:grid gap-x-6', NOTE_GRID[tab])}
      >
        <span>Note</span>
        <span>From</span>
        <span>Read in</span>
      </DataListHeader>
    </div>
  )
}
