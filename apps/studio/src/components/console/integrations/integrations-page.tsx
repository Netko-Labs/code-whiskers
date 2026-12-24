import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { Page } from '@/components/shared/page'
import { TONE_INK } from '@/components/shared/status'
import { TopbarMeta } from '../console-topbar'
import { ConnectionRow } from './connection-row'
import { summaryOf, useConnections } from './lib'

/** The map of what is connected. Every line leads to the page that manages it; none does here. */
export function IntegrationsPage() {
  const groups = useConnections()
  const summary = summaryOf(groups.flatMap((group) => group.entries))

  return (
    <Page>
      {summary && (
        <TopbarMeta>
          <span className={summary.isTrouble ? TONE_INK.error : undefined}>{summary.text}</span>
        </TopbarMeta>
      )}
      <DataList label="Integrations" isDivided>
        {groups.map((group) => [
          <DataGroupHeader key={group.label} label={group.label} count={group.entries.length} />,
          ...group.entries.map((entry) => <ConnectionRow key={entry.name} entry={entry} />),
        ])}
      </DataList>
    </Page>
  )
}
