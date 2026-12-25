import { upperFirst } from '@/shared/letter-case'
import { inWords } from '../../shared/review-model'
import type { BriefUnfixedProps } from '../lib'
import { SettledList } from '../settled-list'
import { BriefLine } from './brief-line'

/** What held the merge and went away without a fix: a person said so, or nobody looked again. */
export function BriefUnfixed({ thread, entries, onToggle }: BriefUnfixedProps) {
  if (entries.length === 0) return null

  return (
    <BriefLine label="Not fixed">
      <p className="m-0 text-pretty text-body">
        {upperFirst(inWords(entries.length, 'finding'))} held the merge and went away without a fix.
      </p>
      <SettledList label="Not fixed" entries={entries} thread={thread} onToggle={onToggle} />
    </BriefLine>
  )
}
