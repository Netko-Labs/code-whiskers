import { KeyValue, KeyValueList, Section } from '@/components/shared/page'
import { formatInteger, Sparkline } from '@/components/shared/stats'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import type { ReleaseSectionProps } from './lib'

/** How much it reported, from where, and whether it still does. */
export function ReleaseEvents({ detail }: ReleaseSectionProps) {
  const { release, stats, environments, histogram } = detail

  if (stats.events === 0) {
    return (
      <Section title="Events">
        <p className="m-0 text-muted-foreground text-ui">No event is stored for it.</p>
      </Section>
    )
  }
  return (
    <Section
      title="Events"
      actions={
        <Sparkline
          values={histogram.map((bucket) => bucket.count)}
          variant="bars"
          tone="neutral"
          width={96}
          height={16}
          label="By day, for two weeks"
        />
      }
    >
      <KeyValueList>
        <KeyValue label="In all" isMono>
          {formatInteger(stats.events)}
        </KeyValue>
        {environments.map((environment) => (
          <KeyValue key={environment.name} label={`In ${environment.name}`} isMono>
            {formatInteger(environment.count)}
          </KeyValue>
        ))}
        <KeyValue label="People affected" isMono={stats.users > 0}>
          {stats.users > 0 ? formatInteger(stats.users) : 'No event names a user'}
        </KeyValue>
        <KeyValue label="Last one">
          <span title={formatDateTime(release.lastSeen)}>{formatAgo(release.lastSeen)}</span>
        </KeyValue>
      </KeyValueList>
    </Section>
  )
}
