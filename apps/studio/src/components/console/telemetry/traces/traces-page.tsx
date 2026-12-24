import { Page } from '@/components/shared/page'
import { TopbarActions, TopbarMeta } from '../../console-topbar'
import { ScopeGate, ScopeOnlyToolbar } from '../../shared/scope-gate'
import { useIsUnused } from '../shared/quiet-window'
import { SaveViewButton } from '../shared/save-view'
import { VERBATIM } from '../shared/telemetry-words'
import { WindowStatus } from '../shared/window-status'
import { suggestTraceViewName, type TracesPageProps, useTraces } from './lib'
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
      <TopbarMeta>
        <WindowStatus search={search} />
      </TopbarMeta>
      {!isUnused && (
        <TopbarActions>
          <SaveViewButton
            section="traces"
            params={{ ...search }}
            suggestion={suggestTraceViewName(search)}
          />
        </TopbarActions>
      )}
      {isUnused ? <ScopeOnlyToolbar /> : <TracesToolbar state={state} />}
      <ScopeGate reason="Traces arrive with a project's key." skeleton={<TracesSkeleton />}>
        <TracesChart state={state} />
        <TracesList state={state} />
      </ScopeGate>
    </Page>
  )
}
