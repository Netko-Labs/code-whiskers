import { Page } from '@/components/shared/page'
import { TopbarActions, TopbarNote } from '../../console-topbar'
import { SaveViewButton } from '../../shared/saved-view'
import { ScopeGate, ScopeOnlyToolbar } from '../../shared/scope-gate'
import { useIsUnused } from '../shared/quiet-window'
import { VERBATIM } from '../shared/telemetry-words'
import { WindowStatus } from '../shared/window-status'
import { parseTraceSearch, suggestTraceViewName, type TracesPageProps, useTraces } from './lib'
import { TracesChart } from './traces-chart'
import { TracesList } from './traces-list'
import { TracesSkeleton } from './traces-skeleton'
import { TracesToolbar } from './traces-toolbar'

/** The page to find the request that was slow or failed, and to see whether it was the only one. */
export function TracesPage({ search }: TracesPageProps) {
  const state = useTraces(search)
  const isUnused = useIsUnused('traces')

  return (
    <Page className={VERBATIM}>
      <TopbarNote>
        <WindowStatus search={search} />
      </TopbarNote>
      {!isUnused && (
        <TopbarActions>
          <SaveViewButton
            section="traces"
            params={{ ...search }}
            read={parseTraceSearch}
            suggestion={suggestTraceViewName(search)}
          />
        </TopbarActions>
      )}
      {isUnused ? <ScopeOnlyToolbar /> : <TracesToolbar state={state} />}
      <ScopeGate
        reason="Traces arrive with a project’s key."
        skeleton={
          <>
            <TracesChart state={state} />
            <TracesSkeleton />
          </>
        }
      >
        <TracesChart state={state} />
        <TracesList state={state} />
      </ScopeGate>
    </Page>
  )
}
