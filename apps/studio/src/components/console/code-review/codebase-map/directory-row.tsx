import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { DataRow, DataRowChevron, DataRowMeta } from '@/components/shared/data-list'
import { formatInteger } from '@/components/shared/stats'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { PathText } from '../../shared/file-path'
import { DirectoryFindings } from './directory-findings'
import { FindingTicks } from './finding-ticks'
import { COLUMN, type DirectoryRowProps, directoryLabel, PLACE_AND_TICKS, placeWords } from './lib'

/** A place and what was found there; it opens to the findings it counted. */
export function DirectoryRow({ spot, repository, scale }: DirectoryRowProps) {
  const [isOpen, setOpen] = useState(false)
  const isRoot = spot.directory === '.'

  return (
    <DataRow
      density="auto"
      render={
        <button type="button" aria-expanded={isOpen} onClick={() => setOpen((open) => !open)} />
      }
      detail={isOpen && <DirectoryFindings place={spot} />}
    >
      <span className={PLACE_AND_TICKS}>
        <span className="flex min-w-0 flex-col">
          <span className={cn('font-medium', !isRoot && 'font-mono text-xs/5')}>
            <PathText path={directoryLabel(spot.directory)} />
          </span>
          <span className="text-pretty text-2xs text-muted-foreground">
            {placeWords(spot, repository)}
          </span>
        </span>
        <span className="min-w-0 self-center">
          <FindingTicks counts={spot} scale={scale} />
        </span>
      </span>
      <DataRowMeta className={cn(COLUMN.total, 'text-foreground')}>
        {formatInteger(spot.findings)}
      </DataRowMeta>
      <DataRowMeta className={COLUMN.pulls}>{formatInteger(spot.pullRequests)}</DataRowMeta>
      <DataRowMeta className={COLUMN.last}>
        <time dateTime={spot.lastSeen.toISOString()} title={formatDateTime(spot.lastSeen)}>
          {formatAge(spot.lastSeen)}
        </time>
      </DataRowMeta>
      <DataRowChevron isOpen={isOpen} />
    </DataRow>
  )
}
