import { Section } from '@/components/shared/page'
import { countOf } from '@/components/shared/stats'
import { Fold } from '../../../shared/settings-ui'
import { type FindingsPartProps, type SettledGroupProps, settledGroups } from '../lib'
import { SettledList } from '../settled-list'

function SettledFold({ group, thread, onToggle }: SettledGroupProps) {
  const { label, hint, entries } = group
  return (
    <Fold label={label} summary={countOf(entries.length, 'finding')}>
      <p className="m-0 py-2.5 text-pretty text-2xs text-muted-foreground">{hint}</p>
      <SettledList
        label={label}
        entries={entries}
        thread={thread}
        onToggle={onToggle}
        className="pb-3"
      />
    </Fold>
  )
}

/** What was raised on the way and is not among the open ones. */
export function SettledFindings({ thread, onToggle }: FindingsPartProps) {
  const groups = settledGroups(thread.entries)
  if (groups.length === 0) return null

  return (
    <Section title="Earlier findings">
      <div className="flex flex-col divide-y divide-rule-soft border-rule-soft border-y">
        {groups.map((group) => (
          <SettledFold key={group.status} group={group} thread={thread} onToggle={onToggle} />
        ))}
      </div>
    </Section>
  )
}
