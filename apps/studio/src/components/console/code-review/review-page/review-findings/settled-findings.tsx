import { DataList } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { CodeText } from '@/components/shared/prose'
import { countOf } from '@/components/shared/stats'
import { Fold } from '../../../shared/settings-ui'
import { FindingRow } from '../../shared/finding-ui'
import { type FindingsPartProps, type SettledGroupProps, settledGroups, settledNote } from '../lib'

function SettledFold({ group, thread, onToggle }: SettledGroupProps) {
  const { label, hint, entries } = group
  return (
    <Fold label={label} summary={countOf(entries.length, 'finding')}>
      <p className="m-0 py-2.5 text-pretty text-2xs text-muted-foreground">{hint}</p>
      <DataList label={label} isInset isAnimated={false} className="pb-3">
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
    </Fold>
  )
}

/** What was raised on the way and is not open any more. */
export function SettledFindings({ thread, onToggle }: FindingsPartProps) {
  const groups = settledGroups(thread.entries)
  if (groups.length === 0) return null

  return (
    <Section title="No longer open">
      <div className="flex flex-col divide-y divide-rule-soft border-rule-soft border-y">
        {groups.map((group) => (
          <SettledFold key={group.status} group={group} thread={thread} onToggle={onToggle} />
        ))}
      </div>
    </Section>
  )
}
