import { DataList } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { FindingRow } from '../../shared/finding-ui'
import { groupByFile, isBlocking, isOver } from '../../shared/review-model'
import { type FindingsPartProps, isCurrent, suggestionWords } from '../lib'

/** Worth doing, and none of them holds the merge: a line each until one is opened. */
export function Suggestions({ thread, onToggle }: FindingsPartProps) {
  const { entries, slug, facts } = thread
  const suggestions = entries.filter(
    ({ status, finding }) => status === 'open' && !isBlocking(finding.severity),
  )
  if (suggestions.length === 0) return null

  return (
    <Section
      title="Suggestions"
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {suggestionWords(suggestions.length, isOver(facts) || !isCurrent(thread))}
        </span>
      }
    >
      <DataList label="Suggestions" isInset isAnimated={false}>
        {groupByFile(suggestions).flatMap(({ findings }) =>
          findings.map((entry) => (
            <FindingRow key={entry.finding.id} entry={entry} slug={slug} onToggle={onToggle} />
          )),
        )}
      </DataList>
    </Section>
  )
}
