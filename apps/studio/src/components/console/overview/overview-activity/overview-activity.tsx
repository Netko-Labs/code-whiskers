import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { DataList, DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { LiveStatus } from '../../shared/live-status'
import type { OverviewActivityProps } from '../lib'
import { FeedEntry } from './feed-entry'

/** Refetched over realtime; anything newer than the page highlights once as it arrives. */
export function OverviewActivity({ feed, isWorkerSilent, className }: OverviewActivityProps) {
  const [openedAt] = useState(() => Date.now())
  const { entries, isLoading, retry } = feed
  const missing = feed.missing.filter((name) => !(isWorkerSilent && name === 'reviews'))
  const isBlank = !isLoading && entries.length + missing.length === 0
  // The headline has said who is silent, so nothing here is not the same as nothing yet.
  if (isBlank && isWorkerSilent) return null

  return (
    <Section
      title="Activity"
      actions={!isWorkerSilent && <LiveStatus />}
      className={cn('min-w-0 self-start', className)}
    >
      {isLoading ? (
        <DataListSkeleton rows={8} isInset />
      ) : (
        <>
          {missing.length > 0 && (
            <LoadNote onRetry={retry}>
              {missing.length > 1
                ? 'Activity did not load.'
                : `The latest ${missing[0]} did not load.`}
            </LoadNote>
          )}
          {entries.length > 0 && (
            <DataList label="Activity" isInset>
              {entries.map((entry) => (
                <FeedEntry key={entry.id} entry={entry} isFresh={entry.at.getTime() > openedAt} />
              ))}
            </DataList>
          )}
          {isBlank && (
            <p className="m-0 text-muted-foreground text-ui">
              Reviews, resolves and regressions show up here as they happen.
            </p>
          )}
        </>
      )}
    </Section>
  )
}
