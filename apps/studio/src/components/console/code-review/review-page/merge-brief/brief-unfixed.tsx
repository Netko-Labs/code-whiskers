import { upperFirst } from '@/shared/letter-case'
import { inWords } from '../../shared/review-model'
import type { BriefUnfixedProps } from '../lib'
import { SettledList } from '../settled-list'
import { BriefLine } from './brief-line'
import { WaivedRow } from './waived-row'

/** What held the merge and went away unchecked: a person said so, or nobody looked again. */
export function BriefUnfixed({ thread, entries, waived, onToggle }: BriefUnfixedProps) {
  const count = entries.length + waived.length
  if (count === 0) return null

  return (
    <BriefLine label="Not checked">
      <p className="m-0 text-pretty text-body">
        {upperFirst(inWords(count, 'finding'))} held the merge, and Whiskers did not check whether{' '}
        {count > 1 ? 'they are' : 'it is'} fixed.
      </p>
      <SettledList label="Not checked" entries={entries} thread={thread} onToggle={onToggle}>
        {waived.map((item) => (
          <WaivedRow key={item.fingerprint} item={item} />
        ))}
      </SettledList>
    </BriefLine>
  )
}
