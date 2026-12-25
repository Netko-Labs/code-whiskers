import { CodeText } from '@/components/shared/prose'
import { countOf } from '@/components/shared/stats'
import { FindingRows } from '../shared/finding-ui'
import { openFindings } from '../shared/review-model'
import {
  basisNote,
  blockersTitle,
  type ReviewThreadProps,
  suggestionWords,
  useFindingToggle,
} from '../shared/review-thread'
import { PANE_FINDINGS } from './lib'

/** What holds the merge, then what does not, under the names the page has for them. */
export function PaneFindings({ thread }: ReviewThreadProps) {
  const { slug, entries } = thread
  const onToggle = useFindingToggle(slug)
  const { blockers, suggestions } = openFindings(entries)
  const basis = basisNote(thread)
  const note = basis && <CodeText>{basis}</CodeText>
  const shared = { slug, limit: PANE_FINDINGS, onToggle }

  return (
    <>
      <FindingRows
        {...shared}
        title={blockersTitle(thread)}
        description={note}
        words={countOf(blockers.length, 'finding')}
        entries={blockers}
      />
      <FindingRows
        {...shared}
        title="Suggestions"
        description={blockers.length === 0 && note}
        words={suggestionWords(suggestions.length, thread)}
        entries={suggestions}
      />
    </>
  )
}
