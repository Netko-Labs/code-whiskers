import { Section } from '@/components/shared/page'
import { countOf } from '@/components/shared/stats'
import type { ReviewNotesProps } from '../lib'
import { NoteList } from '../note-list'

/** What the team had taught it: the notes this review went by, and the ones it could not take. */
export function ReviewNotes({ review, isSkippedTold }: ReviewNotesProps) {
  const { memoryApplied: applied = [], memorySkipped: skipped = [] } = review

  return (
    <>
      {applied.length > 0 && (
        <Section
          title="Team notes it went by"
          actions={
            <span className="text-2xs text-muted-foreground tabular-nums">
              {countOf(applied.length, 'note')}
            </span>
          }
        >
          <NoteList notes={applied} />
        </Section>
      )}
      {!isSkippedTold && skipped.length > 0 && (
        <Section
          title={skipped.length > 1 ? 'Notes that did not fit' : 'A note that did not fit'}
          description={`The change was not held against ${skipped.length > 1 ? 'them. Retire some, or say them' : 'it. Retire one, or say it'} shorter.`}
        >
          <NoteList notes={skipped} />
        </Section>
      )}
    </>
  )
}
