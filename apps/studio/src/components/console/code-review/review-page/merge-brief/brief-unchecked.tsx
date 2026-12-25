import { CodeText } from '@/components/shared/prose'
import { upperFirst } from '@/shared/letter-case'
import { inWords } from '../../shared/review-model'
import type { BriefUncheckedProps } from '../lib'
import { NoteList } from '../note-list'
import { BriefLine } from './brief-line'

/** What the reviewer went without, so a person knows what it did not weigh. */
export function BriefUnchecked({ remarks, notes }: BriefUncheckedProps) {
  if (remarks.length + notes.length === 0) return null

  return (
    <BriefLine label="Reviewed without">
      {remarks.map((remark) => (
        <p key={remark} className="m-0 max-w-[72ch] text-pretty text-body">
          <CodeText>{remark}</CodeText>
        </p>
      ))}
      {notes.length > 0 && (
        <>
          <p className="m-0 text-pretty text-body">
            {upperFirst(inWords(notes.length, 'team note'))} did not fit, so the change was not held
            against {notes.length > 1 ? 'them' : 'it'}.
          </p>
          <NoteList notes={notes} />
        </>
      )}
    </BriefLine>
  )
}
