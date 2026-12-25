import { FindingRows } from '../../shared/finding-ui'
import { openFindings } from '../../shared/review-model'
import { suggestionWords } from '../../shared/review-thread'
import type { FindingsPartProps } from '../lib'

/** Worth doing, and none of them holds the merge. */
export function Suggestions({ thread, onToggle }: FindingsPartProps) {
  const { suggestions } = openFindings(thread.entries)

  return (
    <FindingRows
      title="Suggestions"
      words={suggestionWords(suggestions.length, thread)}
      entries={suggestions}
      slug={thread.slug}
      onToggle={onToggle}
    />
  )
}
