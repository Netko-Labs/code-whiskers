import { DataList } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { FindingRow } from '../shared/finding-ui'
import { type SettledListProps, settledNote } from './lib'

/** Findings that are not open any more, each with how it went. */
export function SettledList({
  label,
  entries,
  thread,
  onToggle,
  className,
  children,
}: SettledListProps) {
  return (
    <DataList label={label} isInset isAnimated={false} className={className}>
      {entries.map((entry) => (
        <FindingRow
          key={entry.finding.id}
          entry={entry}
          slug={thread.slug}
          note={<CodeText>{settledNote(entry, thread.rounds)}</CodeText>}
          onToggle={onToggle}
        />
      ))}
      {children}
    </DataList>
  )
}
