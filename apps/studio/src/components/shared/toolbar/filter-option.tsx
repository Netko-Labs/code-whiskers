import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import type { FilterOptionProps } from './lib'

/** One line of a filter's menu: the whole value, and how much there is of it. */
export function FilterOption({ label, title, count }: FilterOptionProps) {
  return (
    <>
      <span
        title={title ?? label}
        className={cn('min-w-0 flex-1 break-words', title !== label && 'line-clamp-2')}
      >
        {label}
      </span>
      {count !== undefined && (
        <span className="pl-4 font-mono text-2xs text-muted-foreground tabular-nums">
          {formatInteger(count)}
        </span>
      )}
    </>
  )
}
