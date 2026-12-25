import { DataList } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { FindingRow } from '../../shared/finding-ui'
import { capital, inWords } from '../../shared/review-model'
import { type BriefUnfixedProps, settledNote } from '../lib'
import { BriefLine } from './brief-line'

/** What held the merge and went away without a fix: a person said so, or nobody looked again. */
export function BriefUnfixed({ thread, entries, onToggle }: BriefUnfixedProps) {
  if (entries.length === 0) return null

  return (
    <BriefLine label="Not fixed">
      <p className="m-0 text-pretty text-body">
        {capital(inWords(entries.length, 'finding'))} held the merge and went away without a fix.
      </p>
      <DataList label="Not fixed" isInset isAnimated={false}>
        {entries.map((entry) => (
          <FindingRow
            key={entry.finding.id}
            entry={entry}
            slug={thread.slug}
            note={<CodeText>{settledNote(entry, thread.rounds)}</CodeText>}
            onToggle={onToggle}
          />
        ))}
      </DataList>
    </BriefLine>
  )
}
