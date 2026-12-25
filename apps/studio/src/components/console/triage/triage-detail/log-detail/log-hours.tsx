import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { hourColumns, type LogHoursProps } from '../../lib'

const TICK = 'font-mono text-[10px] text-muted-foreground leading-4 tabular-nums'

/** One column an hour; the one that is still running is why it waits. */
export function LogHours({ values }: LogHoursProps) {
  const columns = hourColumns(values)
  const peak = Math.max(...values, 1)

  return (
    <div className="flex flex-col">
      <span className={cn(TICK, 'self-end')}>peak {formatInteger(peak)}</span>
      <ol className="m-0 flex h-20 list-none items-end gap-px border-rule-soft border-b p-0 @2xl:gap-0.5">
        {columns.map(({ count, label }, index) => (
          <li key={label} title={label} className="flex h-full min-w-0 flex-1 items-end">
            <span className="sr-only">{label}</span>
            {count > 0 && (
              <span
                aria-hidden
                style={{ height: `max(3px, ${(count / peak) * 100}%)` }}
                className={cn(
                  'w-full rounded-t-[3px]',
                  index === columns.length - 1 ? 'bg-severity-warning' : 'bg-faint',
                )}
              />
            )}
          </li>
        ))}
      </ol>
      <span aria-hidden className={cn(TICK, 'flex justify-between pt-1.5')}>
        <span>24h ago</span>
        <span>now</span>
      </span>
    </div>
  )
}
