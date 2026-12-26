import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { DataList } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { copyRows } from '../../shared/text-selection'
import type { ExplorerPartProps } from '../lib'
import { LogsQuiet } from '../logs-quiet'
import { LogsVolume } from '../logs-volume'
import { useLogPatterns } from './lib'
import { PatternRow } from './pattern-row'
import { PatternsFooter } from './patterns-footer'
import { PatternsSkeleton } from './patterns-skeleton'

/** What kinds of line there are, the most common first, whatever their level. */
export function LogsPatterns({ explorer }: ExplorerPartProps) {
  const { patterns, isError, isStale, retry } = useLogPatterns(explorer)
  const [openHash, setOpenHash] = useState<string | null>(null)

  return (
    <>
      <LogsVolume explorer={explorer} hasLines={!!patterns} />
      {!patterns && isError && <ErrorState title="Patterns did not load" onRetry={retry} />}
      {!patterns && !isError && <PatternsSkeleton />}
      {patterns?.length === 0 && <LogsQuiet explorer={explorer} />}
      {!!patterns?.length && (
        <section aria-label="Patterns" onCopy={copyRows} className="min-w-0">
          <DataList
            label="Log patterns, the most common first"
            isAnimated={false}
            className={cn('transition-opacity duration-base', isStale && 'opacity-50')}
          >
            {patterns.map((pattern) => (
              <PatternRow
                key={pattern.hash}
                pattern={pattern}
                isOpen={openHash === pattern.hash}
                onToggle={(hash) => setOpenHash((current) => (current === hash ? null : hash))}
                explorer={explorer}
              />
            ))}
          </DataList>
          <PatternsFooter count={patterns.length} explorer={explorer} />
        </section>
      )}
    </>
  )
}
