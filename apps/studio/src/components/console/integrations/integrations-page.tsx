import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { countOf } from '@/components/shared/stats'
import { useMinute } from '@/shared/format-date'
import { TopbarNote } from '../console-topbar'
import { useRetryFailed } from '../shared/failed-reads'
import { ScopeNotFound } from '../shared/scope-empty'
import { ConnectionRow } from './connection-row'
import { summaryOf, useConnections } from './lib'

/** The map of what is connected. Every line leads to the page that manages it; none does here. */
export function IntegrationsPage() {
  const { scope, isUnknown, isRefreshFailed, groups } = useConnections()
  const retry = useRetryFailed()
  useMinute()
  if (isUnknown) return <ScopeNotFound scope={scope} />

  const entries = groups.flatMap((group) => group.entries)
  const summary = summaryOf(entries)
  const failed = entries.filter((entry) => entry.status === 'failed').length

  return (
    <Page>
      {summary && <TopbarNote isTrouble={summary.isTrouble}>{summary.text}</TopbarNote>}
      {(failed > 0 || isRefreshFailed) && (
        <LoadNote isStrip onRetry={retry}>
          {failed > 0
            ? `${failed} of ${countOf(entries.length, 'connection')} did not load.`
            : 'These connections may be out of date because the last refresh did not go through.'}
        </LoadNote>
      )}
      <DataList label="Integrations">
        {groups.map((group) => [
          <DataGroupHeader key={group.label} label={group.label} count={group.entries.length} />,
          ...group.entries.map((entry) => <ConnectionRow key={entry.name} entry={entry} />),
        ])}
      </DataList>
    </Page>
  )
}
