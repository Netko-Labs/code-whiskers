import { useQuery } from '@tanstack/react-query'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { whiskersMergeBriefQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import { mergedAlong } from '../../shared/stack-place'
import { ChangeLines } from '../change-lines'
import {
  changeLines,
  type FindingsPartProps,
  isNothingOut,
  nothingOutWords,
  standingOut,
} from '../lib'
import { BriefLine, BriefLineSkeleton } from './brief-line'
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
  const along = thread.pull && mergedAlong(thread.pull)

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
        {brief.isPending && <BriefLineSkeleton />}
        {along && (
          <BriefLine label="Also merged">
            <span className="text-body">{along}</span>
          </BriefLine>
        )}
        <BriefMerger thread={thread} />
      </dl>
      {brief.isLoadingError && <LoadNote onRetry={retry}>What to look at did not load.</LoadNote>}
    </Section>
  )
}
