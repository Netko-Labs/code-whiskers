import { Page } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { TopbarMeta } from '../../console-topbar'
import { ScopeOnlyToolbar } from '../../shared/scope-gate'
import { CodebaseMapBody } from './codebase-map-body'
import { CodebaseMapToolbar } from './codebase-map-toolbar'
import { type CodebaseMapPageProps, useCodebaseMap, useMapFilter } from './lib'

/** Which parts of the code keep getting findings, and who looks after them. */
export function CodebaseMapPage({ search }: CodebaseMapPageProps) {
  const filter = useMapFilter(search)
  const map = useCodebaseMap(filter)
  const hasNothingToFilter = ['unused', 'no-repository', 'empty-scope'].includes(map.view)

  return (
    <Page>
      {map.rows.length > 0 && <TopbarMeta>{formatInteger(map.rows.length)}</TopbarMeta>}
      {hasNothingToFilter ? <ScopeOnlyToolbar /> : <CodebaseMapToolbar filter={filter} />}
      <CodebaseMapBody map={map} filter={filter} />
    </Page>
  )
}
