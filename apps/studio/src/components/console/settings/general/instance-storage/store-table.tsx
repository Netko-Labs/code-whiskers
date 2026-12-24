import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { formatAge } from '@/shared/format-date'
import { formatBytes, type StoreTableProps } from './lib'

const HEAD = 'py-1.5 text-right font-normal text-2xs text-muted-foreground'
const CELL = 'h-row-compact text-right font-mono text-2xs tabular-nums'

export function StoreTable({ rows }: StoreTableProps) {
  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr>
          <th className={cn(HEAD, 'w-32 text-left sm:w-42')}>Table</th>
          <th aria-hidden className={cn(HEAD, 'max-sm:hidden')} />
          <th className={cn(HEAD, 'w-20')}>On disk</th>
          <th className={cn(HEAD, 'sm:w-24')}>Rows</th>
          <th className={cn(HEAD, 'w-16')}>Oldest</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.table ?? 'other'} className="border-rule-soft border-t">
            <td className={cn(CELL, 'truncate text-left text-xs')}>
              {row.table ?? (
                <span
                  className="font-sans text-muted-foreground text-ui"
                  title="The rest of the database, Postgres’ own tables included"
                >
                  Other tables
                </span>
              )}
            </td>
            <td aria-hidden className="max-sm:hidden">
              <span className="flex h-1.5 pr-4">
                <span
                  style={{ width: `max(2px, ${row.share * 100}%)` }}
                  className={cn('rounded-r-[3px]', row.table ? 'bg-chart-1' : 'bg-rule-strong')}
                />
              </span>
            </td>
            <td className={CELL}>{formatBytes(row.bytes)}</td>
            <td className={cn(CELL, 'text-muted-foreground')}>
              {row.rows !== null && `${row.isEstimate ? '≈' : ''}${formatInteger(row.rows)}`}
            </td>
            <td className={cn(CELL, 'text-muted-foreground')}>
              {row.oldest && formatAge(row.oldest)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
