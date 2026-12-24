import { useState } from 'react'
import { Page } from '@/components/shared/page'
import { ScopeGate, ScopeOnlyToolbar } from '../../shared/scope-gate'
import { useIsUnused } from '../shared/quiet-window'
import { VERBATIM } from '../shared/telemetry-words'
import { type LogsExplorerProps, useLogsExplorer } from './lib'
import { LogsPatterns } from './logs-patterns'
import { LogsSkeleton, LogsStream } from './logs-stream'
import { LogsToolbar } from './logs-toolbar'
import { LogsTopbar } from './logs-topbar'

/** The page to answer "what was it saying when it broke": when, how loud, then the lines. */
export function LogsExplorer({ search }: LogsExplorerProps) {
  const explorer = useLogsExplorer(search)
  const isUnused = useIsUnused('logs')
  const [toolbarFoot, setToolbarFoot] = useState<HTMLElement | null>(null)

  return (
    <Page className={VERBATIM}>
      <LogsTopbar explorer={explorer} isUnused={isUnused} />
      {isUnused ? (
        <ScopeOnlyToolbar />
      ) : (
        <LogsToolbar explorer={explorer} footRef={setToolbarFoot} />
      )}
      <ScopeGate reason="Log lines arrive with a project’s key." skeleton={<LogsSkeleton />}>
        {search.view === 'patterns' ? (
          <LogsPatterns explorer={explorer} />
        ) : (
          <LogsStream explorer={explorer} toolbarFoot={toolbarFoot} />
        )}
      </ScopeGate>
    </Page>
  )
}
