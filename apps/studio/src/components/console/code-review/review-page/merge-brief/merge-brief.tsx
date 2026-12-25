import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { whiskersMergeBriefQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import { ChangeLines } from '../change-lines'
import {
  changeLines,
  type FindingsPartProps,
  isNothingOut,
  nothingOutWords,
  standingOut,
} from '../lib'
import { BriefLine } from './brief-line'
import { BriefMerger } from './brief-merger'
import { BriefPlaces } from './brief-places'
import { BriefUnchecked } from './brief-unchecked'
import { BriefUnfixed } from './brief-unfixed'

/** What a person should look at before pressing merge: the loop is done, the decision is not. */
export function MergeBrief({ thread, onToggle }: FindingsPartProps) {
  const brief = useQuery({ ...whiskersMergeBriefQuery(thread.target), retry: false })
  const retry = useRetryFailed()
  const out = standingOut(thread, brief.data)
  const lines = changeLines(thread)

  return (
    <Section title="Before you merge">
      <dl className="m-0 flex flex-col">
        {lines.length > 0 && (
          <BriefLine label="What it changes">
            <ChangeLines lines={lines} />
          </BriefLine>
        )}
        <BriefPlaces thread={thread} hotspots={out.hotspots} />
        <BriefUnfixed
          thread={thread}
          entries={out.unfixed}
          waived={out.waived}
          onToggle={onToggle}
        />
        <BriefUnchecked remarks={out.remarks} notes={out.skippedNotes} />
        {brief.data && isNothingOut(out) && (
          <BriefLine label="Look closest at">
            <span className="text-body">{nothingOutWords(thread)}</span>
          </BriefLine>
        )}
        <BriefMerger thread={thread} />
      </dl>
      {brief.isPending && <Skeleton className="h-4 w-2/3" />}
      {brief.isLoadingError && <LoadNote onRetry={retry}>What to look at did not load.</LoadNote>}
    </Section>
  )
}
