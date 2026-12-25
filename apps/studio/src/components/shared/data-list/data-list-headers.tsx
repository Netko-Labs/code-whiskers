import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { COLUMN_LABELS, type DataGroupHeaderProps, type DataRowPartProps } from './lib'

/** Column labels above a list that reads as a table. */
export function DataListHeader({ children, className }: DataRowPartProps) {
  return (
    <div className={cn(COLUMN_LABELS, 'flex h-8 shrink-0 items-center gap-3 px-gutter', className)}>
      {children}
    </div>
  )
}

/** Linear-style group band: a label and how many are under it. */
export function DataGroupHeader({ label, count, className }: DataGroupHeaderProps) {
  return (
    <div
      className={cn(
        'flex h-8 shrink-0 items-center gap-2 bg-surface-subtle px-gutter text-2xs',
        className,
      )}
    >
      <span className="font-medium text-foreground">{label}</span>
      {count !== undefined && (
        <span className="font-mono text-muted-foreground tabular-nums">{formatInteger(count)}</span>
      )}
    </div>
  )
}
