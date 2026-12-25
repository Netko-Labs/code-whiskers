import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { DataRowDetail } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { ExternalLink } from '@/components/shared/text-link'
import { whiskersHotspotFindingsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import { firstShown, ShowMore } from '../../../shared/show-more'
import { type DirectoryFindingsProps, openFirst, openWords, PULLS_SHOWN, treeUrl } from '../lib'
import { PullRequestFindings } from './pull-request-findings'

/** What the row counted, by the pull request each was raised on. */
export function DirectoryFindings({ place }: DirectoryFindingsProps) {
  const [isWhole, setWhole] = useState(false)
  const { data, isError } = useQuery({ ...whiskersHotspotFindingsQuery(place), retry: false })
  const retry = useRetryFailed()
  const pulls = openFirst(data?.pullRequests ?? [])
  const shown = isWhole ? pulls.length : firstShown(pulls.length, PULLS_SHOWN)

  return (
    <DataRowDetail className="gap-4 pl-gutter">
      {data ? (
        <>
          <span className="flex items-baseline justify-between gap-4 text-2xs text-muted-foreground">
            {openWords(pulls)}
            <ExternalLink href={treeUrl(place)} className="shrink-0 text-body">
              The directory
            </ExternalLink>
          </span>
          {pulls.slice(0, shown).map((pull) => (
            <PullRequestFindings key={pull.number} pull={pull} directory={place.directory} />
          ))}
          <ShowMore count={pulls.length - shown} what="more" onShow={() => setWhole(true)} />
        </>
      ) : isError ? (
        <LoadNote onRetry={retry}>These findings did not load.</LoadNote>
      ) : (
        <>
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3.5 w-3/5" />
          <Skeleton className="h-3.5 w-1/2" />
        </>
      )}
    </DataRowDetail>
  )
}
