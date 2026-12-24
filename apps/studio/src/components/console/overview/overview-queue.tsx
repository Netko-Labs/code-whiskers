import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import {
  DataList,
  DataListSkeleton,
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowText,
} from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { reasonOf } from '../shared/console-data'
import type { ConsoleItem } from '../shared/console-model'
import { itemRing } from '../shared/ring-state'
import { type OverviewQueueProps, QUEUE_LIMIT } from './lib'

function rowLink(item: ConsoleItem) {
  return item.issue ? (
    <Link to="/console/issues/$issueId" params={{ issueId: item.issue.id }} />
  ) : (
    <Link to="/console/triage/$bucket" params={{ bucket: 'inbox' }} search={{ sel: item.id }} />
  )
}

/** The loudest few things in the inbox. With nothing to show the hero has already said so. */
export function OverviewQueue({ signals }: OverviewQueueProps) {
  const { attention, isLoading } = signals
  const rest = attention.length - QUEUE_LIMIT
  if (!isLoading && attention.length === 0) return null

  return (
    <Section
      title="Loudest first"
      actions={
        <Link
          to="/console/triage/$bucket"
          params={{ bucket: 'inbox' }}
          className="focus-ring flex items-center gap-1 rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground"
        >
          {rest > 0 ? `${formatInteger(rest)} more in the inbox` : 'Open the inbox'}
          <IconArrowRight className="size-3" stroke={1.75} />
        </Link>
      }
    >
      {isLoading ? (
        <DataListSkeleton rows={QUEUE_LIMIT} isInset />
      ) : (
        <DataList label="Needs you" isInset>
          {attention.slice(0, QUEUE_LIMIT).map((item) => (
            <DataRow key={item.id} render={rowLink(item)}>
              <DataRowLead>
                <StateRing {...itemRing(item)} label={undefined} />
              </DataRowLead>
              <DataRowText
                title={item.title}
                description={`${item.scopeLabel} · ${reasonOf(item)}`}
              />
              <DataRowMeta>{item.age}</DataRowMeta>
            </DataRow>
          ))}
        </DataList>
      )}
    </Section>
  )
}
