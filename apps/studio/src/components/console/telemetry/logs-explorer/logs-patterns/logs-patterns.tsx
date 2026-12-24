import { cn } from '@code-whiskers/ui/lib/utils'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { DataList, DataListSkeleton } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { TELEMETRY_LEVELS, whiskersExplorerPatternsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import { QuietWindow } from '../../shared/quiet-window'
import { copyRows } from '../../shared/text-selection'
import { type ExplorerPartProps, LOG_RANGE_FALLBACK } from '../lib'
import { LogsVolume } from '../logs-volume'
import { PatternRow } from './pattern-row'
import { PatternsFooter } from './patterns-footer'

/** What kinds of line there are, the most common first, whatever their level. */
export function LogsPatterns({ explorer }: ExplorerPartProps) {
  const { filter, window } = explorer
  const levels = filter.levels?.length ? filter.levels : [...TELEMETRY_LEVELS]
  const { data, isError, isPlaceholderData } = useQuery({
    ...whiskersExplorerPatternsQuery({ ...filter, levels }, window),
    retry: false,
  })
  const [openHash, setOpenHash] = useState<string | null>(null)
  const retry = useRetryFailed()

  return (
    <>
      <LogsVolume explorer={explorer} hasLines={!!data} />
      {!data && (isError ? <ErrorState onRetry={retry} /> : <DataListSkeleton rows={10} />)}
      {data?.length === 0 && (
        <QuietWindow
          signal="logs"
          search={explorer.search}
          fallback={LOG_RANGE_FALLBACK}
          isFiltered={explorer.isFiltered}
          onClear={explorer.clearFilters}
          onRange={explorer.update}
        />
      )}
      {!!data?.length && (
        <section aria-label="Patterns" onCopy={copyRows} className="min-w-0">
          <DataList
            label="Log patterns, the most common first"
            isAnimated={false}
            className={cn('transition-opacity duration-base', isPlaceholderData && 'opacity-50')}
          >
            {data.map((pattern) => (
              <PatternRow
                key={pattern.hash}
                pattern={pattern}
                isOpen={openHash === pattern.hash}
                onToggle={(hash) => setOpenHash((current) => (current === hash ? null : hash))}
                explorer={explorer}
              />
            ))}
          </DataList>
          <PatternsFooter count={data.length} explorer={explorer} />
        </section>
      )}
    </>
  )
}
