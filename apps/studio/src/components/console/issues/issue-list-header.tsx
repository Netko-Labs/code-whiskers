import { Checkbox } from '@code-whiskers/ui/components/checkbox'
import { cn } from '@code-whiskers/ui/lib/utils'
import { DataListHeader } from '@/components/shared/data-list'
import { COLUMN, type IssueListHeaderProps, SORTED_COLUMN } from './lib'

/** Labels stay lined up with the rows because both size their columns from `COLUMN`. */
export function IssueListHeader({
  sort,
  selectedCount,
  rowCount,
  onToggleAll,
}: IssueListHeaderProps) {
  const isAll = rowCount > 0 && selectedCount === rowCount
  const label = (column: keyof typeof COLUMN, text: string) => (
    <span className={cn(COLUMN[column], SORTED_COLUMN[sort] === column && 'text-foreground')}>
      {text}
    </span>
  )

  return (
    <DataListHeader className="group/header relative @max-2xl/list:hidden">
      <Checkbox
        aria-label="Select every row shown"
        checked={isAll}
        indeterminate={selectedCount > 0 && !isAll}
        disabled={rowCount === 0}
        onCheckedChange={onToggleAll}
        className={cn(
          'absolute left-[calc((var(--gutter)-1rem)/2)] transition-opacity duration-fast',
          selectedCount === 0 &&
            'opacity-0 focus-visible:opacity-100 group-hover/header:opacity-100',
        )}
      />
      <span className="min-w-0 flex-1 pl-7">Issue</span>
      <span className="flex shrink-0 items-center gap-4">
        {label('trend', '14 days')}
        {label('events', 'Events')}
        {label('users', 'Users')}
        {label('lastSeen', 'Last seen')}
        {label('firstSeen', 'First seen')}
        <span className={COLUMN.assignee} />
      </span>
    </DataListHeader>
  )
}
