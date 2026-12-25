import { CodeText } from '@/components/shared/prose'
import { FindingRows } from '../../shared/finding-ui'
import { openFindings } from '../../shared/review-model'
import { basisNote, suggestionWords } from '../../shared/review-thread'
import type { FindingsPartProps } from '../lib'

/** Worth doing, and none of them holds the merge. */
export function Suggestions({ thread, onToggle }: FindingsPartProps) {
  const { blockers, suggestions } = openFindings(thread.entries)
  const note = blockers.length === 0 && basisNote(thread)

  return (
    <FindingRows
      title="Suggestions"
      description={note && <CodeText>{note}</CodeText>}
      words={suggestionWords(suggestions.length, thread)}
      entries={suggestions}
      slug={thread.slug}
      onToggle={onToggle}
    />
  )
}
