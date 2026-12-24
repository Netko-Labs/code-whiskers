import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconArrowRight, IconArrowUpRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import { useRetryFailed } from '../shared/failed-reads'
import {
  type Connection,
  type ConnectionRowProps,
  ROW_ACTION,
  ROW_GRID,
  ROW_SEEN,
  ROW_STATE,
} from './lib'

function targetOf({ link }: Connection) {
  return 'href' in link ? (
    <a href={link.href} target="_blank" rel="noreferrer">
      {link.label}
    </a>
  ) : (
    <Link to={link.to} />
  )
}

export function ConnectionRow({ entry }: ConnectionRowProps) {
  const retry = useRetryFailed()
  if (entry.status !== 'ready') {
    const isFailed = entry.status === 'failed'
    return (
      <DataRow density="auto" className={cn(ROW_GRID, 'hover:bg-transparent')}>
        <DataRowLead>
          <StateRing
            state="dashed"
            tone="neutral"
            label={isFailed ? 'Could not be read' : 'Loading'}
          />
        </DataRowLead>
        <span className="truncate font-medium">{entry.name}</span>
        <span className={ROW_STATE}>
          {isFailed ? (
            'Could not be read, so its state is not known right now.'
          ) : (
            <Skeleton className="h-4 w-3/5" />
          )}
        </span>
        {isFailed && (
          <Button size="xs" variant="outline" className={ROW_ACTION} onClick={retry}>
            Try again
          </Button>
        )}
      </DataRow>
    )
  }

  const { ring, state, seen, link } = entry
  const Arrow = 'href' in link ? IconArrowUpRight : IconArrowRight
  return (
    <DataRow density="auto" className={ROW_GRID} render={targetOf(entry)}>
      <DataRowLead>
        <StateRing {...ring} />
      </DataRowLead>
      <span className="truncate font-medium">{entry.name}</span>
      <span className={ROW_STATE}>{state}</span>
      {seen && (
        <DataRowMeta isOptional className={ROW_SEEN}>
          {seen.verb} {formatAge(seen.at)} ago
        </DataRowMeta>
      )}
      {link.isStep ? (
        <span className={cn(buttonVariants({ size: 'xs', variant: 'outline' }), ROW_ACTION)}>
          {link.label}
        </span>
      ) : (
        <span
          className={cn(
            ROW_ACTION,
            'flex items-center gap-1 text-2xs text-muted-foreground transition-colors group-hover/row:text-foreground',
          )}
        >
          {link.label}
          <Arrow className="size-3" stroke={1.75} />
        </span>
      )}
    </DataRow>
  )
}
