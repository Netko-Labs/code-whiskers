import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconArrowRight, IconArrowUpRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowNote } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { StateRing, TONE_INK } from '@/components/shared/status'
import { endLinesOnDots, FACT_DOT } from '@/shared/facts'
import { formatAgo } from '@/shared/format-date'
import { elsewhereSentence, ShowAllRepositories } from '../shared/scope-empty'
import {
  type Connection,
  type ConnectionRowProps,
  ROW_ACTION,
  ROW_GRID,
  ROW_SEEN,
  ROW_STATE,
  ROW_STEP,
  ROW_WIDE_STEP,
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
  if (entry.status !== 'ready') {
    const isFailed = entry.status === 'failed'
    const elsewhere =
      entry.status === 'elsewhere' ? elsewhereSentence(entry.subject, entry.owner) : null
    return (
      <DataRow density="auto" className={cn(ROW_GRID, 'hover:bg-transparent')}>
        <DataRowLead>
          <StateRing
            state="dashed"
            tone="neutral"
            label={elsewhere ? undefined : isFailed ? 'Did not load' : 'Loading'}
          />
        </DataRowLead>
        <span className="truncate font-medium">{entry.name}</span>
        <span className={ROW_STATE}>
          {elsewhere ?? (isFailed ? 'Did not load' : <Skeleton className="h-4 w-3/5" />)}
        </span>
        {entry.status === 'elsewhere' && entry.scope && (
          <span className={ROW_WIDE_STEP}>
            <ShowAllRepositories scope={entry.scope} size="xs" />
          </span>
        )}
      </DataRow>
    )
  }

  const { ring, state, trouble, remedy, seen, link } = entry
  const Arrow = 'href' in link ? IconArrowUpRight : IconArrowRight
  return (
    <DataRow density="auto" className={ROW_GRID} render={targetOf(entry)}>
      <DataRowLead>
        <StateRing {...ring} />
      </DataRowLead>
      <span className="truncate font-medium">{entry.name}</span>
      <span className={cn(ROW_STATE, link.isStep && 'col-span-1')}>
        {state && endLinesOnDots(state)}
        {state && trouble && FACT_DOT}
        {trouble && <span className={TONE_INK[ring.tone]}>{trouble}</span>}
        {remedy && (
          <>
            {'. '}
            <CodeText>{remedy}</CodeText>
          </>
        )}
      </span>
      {seen && (
        <DataRowNote isOptional className={ROW_SEEN}>
          {seen.verb} {formatAgo(seen.at)}
        </DataRowNote>
      )}
      {link.isStep ? (
        <span className={cn(buttonVariants({ size: 'xs', variant: 'outline' }), ROW_STEP)}>
          {link.label}
        </span>
      ) : (
        <span
          className={cn(
            ROW_ACTION,
            'flex h-5 items-center gap-1 text-2xs text-muted-foreground transition-colors group-hover/row:text-foreground',
          )}
        >
          {link.label}
          <Arrow className="size-3" stroke={1.75} />
        </span>
      )}
    </DataRow>
  )
}
