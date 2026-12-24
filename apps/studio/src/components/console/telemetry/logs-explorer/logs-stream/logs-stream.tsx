import { cn } from '@code-whiskers/ui/lib/utils'
import { Fragment } from 'react'
import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { ErrorState, LoadNote } from '@/components/shared/empty-state'
import { QuietWindow } from '../../shared/quiet-window'
import { copyRows } from '../../shared/text-selection'
import { LOG_RANGE_FALLBACK } from '../lib'
import { LogsVolume } from '../logs-volume'
import { dayBands, type LogsStreamProps, useLogTail } from './lib'
import { LogRow } from './log-row'
import { LogsSkeleton } from './logs-skeleton'
import { LogsStreamFooter } from './logs-stream-footer'
import { NewLinesPill } from './new-lines-pill'

/** Newest first, always by the time a line was written, also while more of them come in. */
export function LogsStream({ explorer, toolbarFoot }: LogsStreamProps) {
  const tail = useLogTail(explorer)

  return (
    <>
      <LogsVolume explorer={explorer} hasLines={!tail.isPending && !tail.isError} />
      <section
        aria-label="Log lines"
        onCopy={copyRows}
        className="relative flex min-w-0 grow flex-col"
      >
        <div ref={tail.topRef} aria-hidden className="h-px" />
        <NewLinesPill
          count={tail.waiting}
          isAway={tail.isAway}
          toolbarFoot={toolbarFoot}
          onShow={tail.showNewest}
        />
        {tail.isBehind && (
          <div role="status" className="border-border border-b px-gutter py-2">
            <LoadNote>New lines did not load. Trying again every few seconds.</LoadNote>
          </div>
        )}
        {tail.isPending ? (
          <LogsSkeleton />
        ) : tail.isError ? (
          <ErrorState onRetry={tail.retry} />
        ) : tail.lines.length === 0 ? (
          <QuietWindow
            signal="logs"
            search={explorer.search}
            fallback={LOG_RANGE_FALLBACK}
            isFiltered={explorer.isFiltered}
            onClear={explorer.clearFilters}
            onRange={explorer.update}
          />
        ) : (
          <>
            <DataList
              label="Lines, newest first"
              isAnimated={false}
              className={cn(
                'transition-opacity duration-base',
                tail.isFollowing && '[overflow-anchor:none]',
                tail.isStale && 'opacity-50',
              )}
            >
              {dayBands(tail.lines).map((day) => (
                <Fragment key={day.key}>
                  {day.label && <DataGroupHeader label={day.label} />}
                  {day.lines.map((line) => (
                    <LogRow
                      key={line.id}
                      line={line}
                      isFresh={line.id > tail.seenId}
                      isOpen={tail.openIds.has(line.id)}
                      onToggle={tail.toggle}
                      explorer={explorer}
                    />
                  ))}
                </Fragment>
              ))}
            </DataList>
            <LogsStreamFooter shown={tail.lines.length} older={tail.older} explorer={explorer} />
          </>
        )}
      </section>
    </>
  )
}
